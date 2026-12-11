'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  type Edge,
  type Node,
  type NodeProps,
  Handle,
  MarkerType,
  Position,
  useNodesState,
} from '@xyflow/react';
import { GitMerge, Network, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatCaSubject } from '@/lib/ca-utils';
import type { CA } from '@/lib/ca-data';
import type { ApiCryptoEngine } from '@/types/crypto-engine';
import { CaFlowCanvas } from './CaFlowCanvas';
import { CaCard, CA_CARD_HEIGHT, CA_CARD_WIDTH } from './CaCard';
import { layoutTree } from './ca-tree-layout';
import { buildKeyGraph, findCrossSignGroups } from './ca-key-graph';
import { buildHierarchyModel, type HierarchyGroup } from './ca-hierarchy-model';

interface CaHierarchyViewProps {
  cas: CA[];
  allCryptoEngines: ApiCryptoEngine[];
  router: ReturnType<typeof import('@/lib/router').useRouter>;
}

const TREE_LAYOUT = { nodeWidth: CA_CARD_WIDTH, nodeHeight: CA_CARD_HEIGHT, gapX: 32, gapY: 72, rootGapX: 96 };
const ARROW = { type: MarkerType.ArrowClosed, width: 16, height: 16 };

// A cross-signed set is drawn as a box with its CAs side by side, so each keeps free handles for its own issuer and issued CAs.
const GROUP_PADDING = 16;
const GROUP_HEADER = 36;
const GROUP_GAP = 16;
const GROUP_SIZE = {
  width: (members: number) => GROUP_PADDING * 2 + members * CA_CARD_WIDTH + (members - 1) * GROUP_GAP,
  height: GROUP_HEADER + CA_CARD_HEIGHT + GROUP_PADDING,
};

interface CaNodeData extends Record<string, unknown> {
  ca: CA;
  engine?: ApiCryptoEngine;
  onOpenCa: (caId: string) => void;
}

interface GroupNodeData extends Record<string, unknown> {
  subject: string;
  count: number;
}

type CaFlowNode = Node<CaNodeData, 'ca'>;
type GroupFlowNode = Node<GroupNodeData, 'crossSignGroup'>;
type HierarchyFlowNode = CaFlowNode | GroupFlowNode;

const CaNode = ({ data }: NodeProps<CaFlowNode>) => {
  const { ca, engine, onOpenCa } = data;

  return (
    <CaCard ca={ca} engine={engine} onClick={() => onOpenCa(ca.id)}>
      <Handle type="target" position={Position.Top} className="opacity-0" isConnectable={false} />
      <Handle type="source" position={Position.Bottom} className="opacity-0" isConnectable={false} />
    </CaCard>
  );
};

/** Box around the CAs that cross-sign one another: same key and subject, certified by different issuers. */
const CrossSignGroupNode = ({ data }: NodeProps<GroupFlowNode>) => (
  <div
    className="size-full rounded-xl border-2 border-dashed border-sky-500/40 bg-sky-500/5"
    title={`${data.count} certificates of the same key and subject signed by different issuers`}
  >
    <div className="flex items-center gap-2 px-3 text-xs text-muted-foreground" style={{ height: GROUP_HEADER }}>
      <Badge variant="info"><GitMerge />Cross-signed</Badge>
      <span className="min-w-0 truncate">{data.subject}</span>
      <span className="ml-auto tabular-nums">{data.count} CAs</span>
    </div>
  </div>
);

const nodeTypes = { ca: CaNode, crossSignGroup: CrossSignGroupNode };

export const CaHierarchyView: React.FC<CaHierarchyViewProps> = ({ cas, allCryptoEngines, router }) => {
  const [nodes, setNodes, onNodesChange] = useNodesState<HierarchyFlowNode>([]);
  const [layoutVersion, setLayoutVersion] = useState(0);
  const [groupCrossSigned, setGroupCrossSigned] = useState(false);

  const onOpenCa = useCallback(
    (caId: string) => router.push(`/certificate-authorities/details?caId=${caId}`),
    [router],
  );

  const crossGroups = useMemo(() => findCrossSignGroups(buildKeyGraph(cas, [], [])), [cas]);
  const crossSignedCount = useMemo(() => crossGroups.reduce((sum, group) => sum + group.length, 0), [crossGroups]);

  const model = useMemo(
    () => buildHierarchyModel(cas, groupCrossSigned ? crossGroups : [], GROUP_SIZE),
    [cas, crossGroups, groupCrossSigned],
  );
  const positions = useMemo(() => layoutTree(model.roots, TREE_LAYOUT), [model]);

  const edges = useMemo<Edge[]>(
    () => model.edges.map(edge => ({
      ...edge,
      type: 'smoothstep',
      focusable: false,
      markerEnd: ARROW,
    })),
    [model],
  );

  useEffect(() => {
    const enginesById = new Map(allCryptoEngines.map(engine => [engine.id, engine]));
    const caNode = (ca: CA, extra: Partial<CaFlowNode> = {}): CaFlowNode => ({
      id: ca.id,
      type: 'ca',
      position: positions.get(ca.id) ?? { x: 0, y: 0 },
      data: { ca, engine: ca.kmsKeyId ? enginesById.get(ca.kmsKeyId) : undefined, onOpenCa },
      ...extra,
    });
    const groupNodes = model.groups.flatMap((group: HierarchyGroup): HierarchyFlowNode[] => [
      {
        id: group.id,
        type: 'crossSignGroup',
        position: positions.get(group.id) ?? { x: 0, y: 0 },
        data: { subject: formatCaSubject(group.cas[0]), count: group.cas.length },
        style: { width: GROUP_SIZE.width(group.cas.length), height: GROUP_SIZE.height },
        selectable: false,
        draggable: false,
      },
      ...group.cas.map((ca, index) => caNode(ca, {
        parentId: group.id,
        extent: 'parent',
        position: { x: GROUP_PADDING + index * (CA_CARD_WIDTH + GROUP_GAP), y: GROUP_HEADER },
      })),
    ]);
    setNodes([...groupNodes, ...model.plain.map(ca => caNode(ca))]);
    setLayoutVersion(version => version + 1);
  }, [model, positions, allCryptoEngines, onOpenCa, setNodes]);

  return (
    <CaFlowCanvas
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      onNodesChange={onNodesChange}
      fitSignal={layoutVersion || null}
      downloadName="ca-hierarchy"
      toolbarLeading={
        <Button
          variant={groupCrossSigned ? 'secondary' : 'outline'}
          size="sm"
          aria-pressed={groupCrossSigned}
          onClick={() => setGroupCrossSigned(on => !on)}
          disabled={!groupCrossSigned && crossGroups.length === 0}
          title={groupCrossSigned ? 'Show CAs in their issuer branches' : 'Group cross-signed CAs (same key and subject, different issuers) in a box'}
        >
          <GitMerge data-icon="inline-start" />
          Cross-signed
          <span className="tabular-nums text-muted-foreground">{crossSignedCount}</span>
          {groupCrossSigned && <X data-icon="inline-end" />}
        </Button>
      }
      legend={
        <>
          <p className="mb-1.5 font-medium text-foreground">How to read this hierarchy</p>
          <p className="flex items-start gap-2">
            <Network className="mt-0.5 size-3.5 shrink-0" />
            <span>Each card is a certification authority. Click one to open it.</span>
          </p>
          <p className="mt-1 flex items-start gap-2">
            <svg className="mt-1.5 h-2 w-3.5 shrink-0 overflow-visible" aria-hidden>
              <line x1="0" y1="4" x2="10" y2="4" stroke="currentColor" strokeWidth="1.5" />
              <path d="M10 1 L14 4 L10 7 Z" fill="currentColor" />
            </svg>
            <span>Arrows point from an issuer to the CAs it issued. Hover a CA to trace its connections.</span>
          </p>
          {groupCrossSigned && (
            <p className="mt-1 flex items-start gap-2">
              <GitMerge className="mt-0.5 size-3.5 shrink-0" />
              <span>
                Each dashed box holds the CAs with the same key and subject that were signed by different issuers.
                Every CA keeps the arrow from its own issuer.
              </span>
            </p>
          )}
        </>
      }
    />
  );
};
