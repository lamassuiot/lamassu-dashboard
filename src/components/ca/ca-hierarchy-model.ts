import type { CA } from '@/lib/ca-data';
import type { TreeLayoutNode } from './ca-tree-layout';

export interface HierarchyEdge {
  id: string;
  source: string;
  target: string;
}

export interface HierarchyGroup {
  id: string;
  cas: CA[];
}

export interface HierarchyModel {
  /** Forest to lay out: each cross-signed set is one node, wide enough for its cards in a row. */
  roots: TreeLayoutNode[];
  groups: HierarchyGroup[];
  /** CAs outside any group, in tree order. */
  plain: CA[];
  /** Issuer -> issued CA, between cards, wherever the cards end up. */
  edges: HierarchyEdge[];
}

export interface GroupSize {
  width: (members: number) => number;
  height: number;
}

export const hierarchyGroupId = (firstCaId: string) => `group:${firstCaId}`;

interface Entry {
  ca: CA;
  parentId?: string;
}

function flattenCas(cas: CA[], parentId?: string, out: Entry[] = []): Entry[] {
  for (const ca of cas) {
    out.push({ ca, parentId });
    flattenCas(ca.children ?? [], ca.id, out);
  }
  return out;
}

/**
 * Turns the CA tree into a layout forest. Each set in `crossGroups` is pulled out of its branches
 * into a single node holding all its CAs, placed under the first issuer that does not lead back to
 * it (mutually cross-signing roots would otherwise be each other's ancestors). Without groups the
 * forest is the CA tree itself.
 */
export function buildHierarchyModel(cas: CA[], crossGroups: CA[][], groupSize: GroupSize): HierarchyModel {
  const entries = flattenCas(cas);
  const known = new Set(entries.map(entry => entry.ca.id));

  const groups: HierarchyGroup[] = [];
  const groupIdOf = new Map<string, string>();
  for (const members of crossGroups) {
    const present = members.filter(ca => known.has(ca.id) && !groupIdOf.has(ca.id));
    if (present.length < 2) continue;
    const id = hierarchyGroupId(present[0].id);
    groups.push({ id, cas: present });
    present.forEach(ca => groupIdOf.set(ca.id, id));
  }
  const containerOf = (caId: string) => groupIdOf.get(caId) ?? caId;

  const parentCandidates = new Map<string, string[]>();
  const order: string[] = [];
  for (const { ca, parentId } of entries) {
    const container = containerOf(ca.id);
    if (!parentCandidates.has(container)) {
      parentCandidates.set(container, []);
      order.push(container);
    }
    if (parentId && containerOf(parentId) !== container) parentCandidates.get(container)!.push(containerOf(parentId));
  }

  const layoutParent = new Map<string, string>();
  const leadsBackTo = (container: string, candidate: string) => {
    for (let current: string | undefined = candidate; current; current = layoutParent.get(current)) {
      if (current === container) return true;
    }
    return false;
  };
  for (const container of order) {
    const parent = parentCandidates.get(container)!.find(candidate => !leadsBackTo(container, candidate));
    if (parent) layoutParent.set(container, parent);
  }

  const groupById = new Map(groups.map(group => [group.id, group]));
  const nodes = new Map<string, TreeLayoutNode>(order.map(id => {
    const group = groupById.get(id);
    return [id, group ? { id, width: groupSize.width(group.cas.length), height: groupSize.height } : { id }];
  }));
  const roots: TreeLayoutNode[] = [];
  for (const container of order) {
    const node = nodes.get(container)!;
    const parent = layoutParent.get(container);
    if (parent) {
      const parentNode = nodes.get(parent)!;
      (parentNode.children ??= []).push(node);
    } else {
      roots.push(node);
    }
  }

  return {
    roots,
    groups,
    plain: entries.map(entry => entry.ca).filter(ca => !groupIdOf.has(ca.id)),
    edges: entries
      .filter(entry => entry.parentId)
      .map(({ ca, parentId }) => ({ id: `${parentId}->${ca.id}`, source: parentId!, target: ca.id })),
  };
}
