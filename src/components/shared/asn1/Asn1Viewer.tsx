import { useCallback, useId, useMemo, useState, type JSX, type MouseEvent } from 'react';
import { AlertTriangle, Binary, ChevronDown, ChevronRight, Copy, Download, FileText, ListTree, SquareTerminal, type LucideIcon } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useBackgroundCommand } from '@/components/terminal/background';
import { sileo } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { decomposeTagByte, getHexTagColor, getTypeColor } from './asn1-colors';
import {
  ASN1_KNOWN_TYPES,
  ASN1_TYPE_AUTO,
  ASN1_TYPE_NONE,
  bytesToBase64,
  collectParentIds,
  decodeAsn1,
  findNodeAt,
  inputToBytes,
  type Asn1Decoded,
  type Asn1Node,
} from './asn1-decode';
import { Asn1OpenSslView, useOpenSslInspection, type OpenSslInspectionState } from './Asn1OpenSslView';
import { ASN1ColorLegend } from './ASN1ColorLegend';
import { ASN1Panel } from './ASN1Panel';

/** Bytes shown in the hex dump; larger inputs are cut with a note (the tree still covers everything). */
const MAX_HEX_BYTES = 16 * 1024;
const BYTES_PER_ROW = 16;
/** Content bytes shown next to a primitive node in the merged view. */
const MERGED_CONTENT_BYTES = 16;
/** Values longer than this may be truncated in a tree row; shorter ones are always shown in full. */
const SHRINKABLE_VALUE_LENGTH = 40;

interface ByteRange {
  start: number;
  end: number;
}

export interface Asn1ViewerProps {
  /** DER bytes, or text: PEM, hex or Base64 (the form the API returns CMP messages in). */
  data?: Uint8Array | string | null;
  /** Initial type: ASN1_TYPE_AUTO (default), ASN1_TYPE_NONE or one of ASN1_KNOWN_TYPES. */
  defaultType?: string;
  showHexDump?: boolean;
  showBase64?: boolean;
  /** Maximum height of the structure and hex panels before they scroll. */
  height?: string | number;
  emptyMessage?: string;
  className?: string;
}

const toHex = (bytes: Uint8Array, from: number, to: number) =>
  Array.from(bytes.subarray(from, to), byte => byte.toString(16).padStart(2, '0').toUpperCase()).join(' ');

/** Hex shown beside a node in the merged view: the header, plus the start of the content for primitive values. */
function mergedHex(node: Asn1Node, bytes: Uint8Array): string {
  if (node.children.length) return toHex(bytes, node.start, node.contentStart);
  const end = Math.min(node.end, node.contentStart + MERGED_CONTENT_BYTES);
  return toHex(bytes, node.start, end) + (end < node.end ? ' …' : '');
}

function tagByteColor(byte: number, colorsEnabled: boolean): string {
  if (!colorsEnabled) return '';
  const hex = byte.toString(16).padStart(2, '0');
  return getHexTagColor(hex, true) || `${decomposeTagByte(hex).classColor} font-semibold`;
}

function collectTagOffsets(node: Asn1Node, offsets = new Set<number>()): Set<number> {
  offsets.add(node.start);
  node.children.forEach(child => collectTagOffsets(child, offsets));
  return offsets;
}

function downloadBlob(content: BlobPart, filename: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

async function copyToClipboard(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    sileo.success({ title: 'Copied to clipboard!' });
  } catch {
    sileo.error({ title: 'Copy failed', description: 'Could not access the clipboard.' });
  }
}

interface TreeRowProps {
  node: Asn1Node;
  depth: number;
  bytes: Uint8Array;
  collapsed: ReadonlySet<string>;
  onToggle: (id: string) => void;
  hovered: ByteRange | null;
  onHover: (range: ByteRange | null) => void;
  mergedView: boolean;
  highlightParent: boolean;
  colorsEnabled: boolean;
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** Tooltip of a tree row: where the element sits in the data. */
function rowTitle(node: Asn1Node): string {
  return `Offset ${node.start}, header ${plural(node.contentStart - node.start, 'byte')}, content ${plural(node.end - node.contentStart, 'byte')}`;
}

/** The hovered bytes are this node's (or, with `highlightParent`, lie inside it). */
function isRowHighlighted(node: Asn1Node, hovered: ByteRange | null, highlightParent: boolean): boolean {
  if (hovered === null) return false;
  if (highlightParent) return node.start <= hovered.start && hovered.end <= node.end;
  return node.start === hovered.start && node.end === hovered.end;
}

function NodeLabel({ node, colorsEnabled }: Readonly<{ node: Asn1Node; colorsEnabled: boolean }>): JSX.Element {
  // Without type colours, the schema names carry the highlight instead.
  const fieldClass = colorsEnabled ? 'text-foreground' : 'text-primary';
  const defNameClass = colorsEnabled ? 'text-muted-foreground' : 'text-primary';
  return (
    <span className="flex min-w-0 flex-1 items-baseline gap-1.5">
      {node.field && <span className={cn('shrink-0 font-semibold', fieldClass)}>{node.field}</span>}
      {node.defName && <span className={cn('shrink-0 italic', defNameClass)}>{node.defName}</span>}
      <span className={cn('shrink-0 font-semibold', getTypeColor(node.typeName, colorsEnabled))}>{node.typeName}</span>
      {node.mismatch && (
        <span className="shrink-0 text-amber-600 dark:text-amber-400" title="The encoded type does not match the definition">[?]</span>
      )}
      {node.encapsulates && <span className="shrink-0 text-muted-foreground">(encapsulates)</span>}
      {node.value && (
        <span
          className={cn(
            'truncate',
            // Short values (OIDs, numbers, names) stay whole; the description beside them is cut first.
            node.value.length > SHRINKABLE_VALUE_LENGTH ? 'min-w-0' : 'shrink-0',
            node.constructed ? 'text-muted-foreground' : 'text-foreground',
          )}
          title={node.value}
        >
          {node.value}
        </span>
      )}
      {node.detail && <span className="min-w-0 truncate text-muted-foreground" title={node.detail}>{node.detail}</span>}
    </span>
  );
}

function TreeRow({ node, depth, bytes, collapsed, onToggle, hovered, onHover, mergedView, highlightParent, colorsEnabled }: Readonly<TreeRowProps>): JSX.Element {
  const hasChildren = node.children.length > 0;
  const isExpanded = hasChildren && !collapsed.has(node.id);
  const rowProps = {
    className: cn(
      'flex w-full items-center gap-1 rounded py-0.5 pr-1 text-left font-mono text-xs leading-tight tracking-tight transition-colors',
      isRowHighlighted(node, hovered, highlightParent) ? 'border-l-2 border-primary bg-primary/10' : 'hover:bg-muted/60',
    ),
    // Leaf rows have no chevron; indent them so their text lines up with their siblings'.
    style: { paddingLeft: `${depth * 12 + (hasChildren ? 0 : 16)}px` },
    title: rowTitle(node),
    onMouseEnter: () => onHover({ start: node.start, end: node.end }),
    onMouseLeave: () => onHover(null),
  };
  const content = (
    <>
      {hasChildren && (
        <span className="flex h-4 w-4 shrink-0 items-center justify-center">
          {isExpanded
            ? <ChevronDown className="h-3 w-3 text-muted-foreground" />
            : <ChevronRight className="h-3 w-3 text-muted-foreground" />}
        </span>
      )}
      <NodeLabel node={node} colorsEnabled={colorsEnabled} />
      {mergedView && <span className="ml-4 shrink-0 text-muted-foreground">{mergedHex(node, bytes)}</span>}
    </>
  );

  return (
    <div className="select-none">
      {hasChildren ? (
        <button
          type="button"
          {...rowProps}
          className={cn(rowProps.className, 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring')}
          aria-expanded={isExpanded}
          onClick={() => onToggle(node.id)}
        >
          {content}
        </button>
      ) : (
        <div {...rowProps}>{content}</div>
      )}

      {isExpanded && node.children.map(child => (
        <TreeRow
          key={child.id}
          node={child}
          depth={depth + 1}
          bytes={bytes}
          collapsed={collapsed}
          onToggle={onToggle}
          hovered={hovered}
          onHover={onHover}
          mergedView={mergedView}
          highlightParent={highlightParent}
          colorsEnabled={colorsEnabled}
        />
      ))}
    </div>
  );
}

interface HexDumpProps {
  bytes: Uint8Array;
  tagOffsets: ReadonlySet<number>;
  hovered: ByteRange | null;
  onHoverByte: (offset: number | null) => void;
  colorsEnabled: boolean;
}

/** Hovered element bytes form one highlighted band; otherwise tag bytes get their type colour. */
function hexByteClass(offset: number, byte: number, { hovered, tagOffsets, colorsEnabled }: Pick<HexDumpProps, 'hovered' | 'tagOffsets' | 'colorsEnabled'>): string {
  if (hovered !== null && offset >= hovered.start && offset < hovered.end) {
    return cn(
      'bg-primary/15 text-foreground',
      offset === hovered.start && 'rounded-l',
      offset === hovered.end - 1 && 'rounded-r',
    );
  }
  if (tagOffsets.has(offset)) return cn('rounded', tagByteColor(byte, colorsEnabled));
  return 'text-foreground';
}

const asciiOf = (byte: number) => (byte >= 0x20 && byte < 0x7f ? String.fromCodePoint(byte) : '.');

function HexDump({ bytes, tagOffsets, hovered, onHoverByte, colorsEnabled }: Readonly<HexDumpProps>): JSX.Element {
  const shown = Math.min(bytes.length, MAX_HEX_BYTES);
  const offsetDigits = Math.max(4, (shown - 1).toString(16).length);
  const rows: number[] = [];
  for (let offset = 0; offset < shown; offset += BYTES_PER_ROW) rows.push(offset);

  // One delegated handler instead of a listener per byte.
  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    const offset = (event.target as HTMLElement).dataset.offset;
    onHoverByte(offset === undefined ? null : Number(offset));
  };

  return (
    <div className="font-mono text-xs leading-tight tracking-tight" onMouseMove={handleMouseMove} onMouseLeave={() => onHoverByte(null)}>
      {rows.map(rowStart => {
        const rowBytes = bytes.subarray(rowStart, Math.min(rowStart + BYTES_PER_ROW, shown));
        return (
          <div key={rowStart} className="flex whitespace-pre">
            <span className="mr-3 font-medium text-muted-foreground">{rowStart.toString(16).padStart(offsetDigits, '0').toUpperCase()}</span>
            <span className="mr-3">
              {Array.from(rowBytes, (byte, index) => {
                const offset = rowStart + index;
                return (
                  <span
                    key={offset}
                    data-offset={offset}
                    className={cn(
                      'inline-block w-[2.6ch] cursor-default text-center',
                      hexByteClass(offset, byte, { hovered, tagOffsets, colorsEnabled }),
                    )}
                  >
                    {byte.toString(16).padStart(2, '0').toUpperCase()}
                  </span>
                );
              })}
            </span>
            <span className="text-muted-foreground">{Array.from(rowBytes, asciiOf).join('')}</span>
          </div>
        );
      })}
      {bytes.length > shown && (
        <p className="pt-2 text-muted-foreground">… {plural(bytes.length - shown, 'more byte')} not shown.</p>
      )}
    </div>
  );
}

function resolveBytes(data: Asn1ViewerProps['data']): { bytes: Uint8Array | null; error: string | null } {
  if (!data) return { bytes: null, error: null };
  if (data instanceof Uint8Array) return { bytes: data, error: null };
  try {
    return { bytes: inputToBytes(data), error: null };
  } catch (error) {
    return { bytes: null, error: error instanceof Error ? error.message : 'Invalid input.' };
  }
}

type DetailsView = 'hex' | 'openssl';

interface DetailsPanelProps {
  views: DetailsView[];
  view: DetailsView;
  onViewChange: (view: DetailsView) => void;
  height: string | number;
  hexDump: JSX.Element;
  onCopyHex: () => void;
  openSsl: OpenSslInspectionState;
}

const DETAILS_VIEWS: Record<DetailsView, { title: string; icon: LucideIcon }> = {
  hex: { title: 'Hex dump', icon: Binary },
  openssl: { title: 'OpenSSL', icon: SquareTerminal },
};

/** Right-hand panel: the hex dump and, when the background terminal is available, OpenSSL's reading of the data. */
function DetailsPanel({ views, view, onViewChange, height, hexDump, onCopyHex, openSsl }: Readonly<DetailsPanelProps>): JSX.Element {
  const { title, icon } = DETAILS_VIEWS[view];
  // Copy what the active tab shows: the hex dump, or OpenSSL's output once there is some.
  let copy: (() => void) | null = null;
  if (view === 'hex') copy = onCopyHex;
  else if (openSsl.run?.status === 'done') {
    const { output } = openSsl.run;
    copy = () => {
      void copyToClipboard(output);
    };
  }

  return (
    <Tabs value={view} onValueChange={value => onViewChange(value as DetailsView)}>
      <ASN1Panel
        icon={icon}
        title={title}
        bodyClassName="bg-muted/10"
        actions={
          <>
            {views.length > 1 && (
              <TabsList className="h-7">
                {views.map(entry => (
                  <TabsTrigger key={entry} value={entry} className="px-2 text-xs">{DETAILS_VIEWS[entry].title}</TabsTrigger>
                ))}
              </TabsList>
            )}
            {copy && (
              <Button variant="ghost" size="sm" onClick={copy}>
                <Copy className="h-3.5 w-3.5" />
                Copy
              </Button>
            )}
          </>
        }
      >
        {views.includes('hex') && (
          <TabsContent value="hex" className="mt-0">
            <div className="overflow-auto p-3" style={{ maxHeight: height }}>{hexDump}</div>
          </TabsContent>
        )}
        {views.includes('openssl') && (
          <TabsContent value="openssl" className="mt-0">
            <Asn1OpenSslView {...openSsl} height={height} />
          </TabsContent>
        )}
      </ASN1Panel>
    </Tabs>
  );
}

function structureDescription(decoded: Asn1Decoded): string {
  const size = `${decoded.bytes.length} bytes`;
  return decoded.type ? `${size} · ${decoded.type.description}` : size;
}

function typeOptionLabel(description: string, decoded: Asn1Decoded | null): string {
  const candidate = decoded?.candidates.find(entry => entry.description === description);
  return candidate ? `${description} (${Math.round(candidate.match * 100)}%)` : description;
}

/**
 * ASN.1 viewer for DER data: structure tree with field names from asn1js's RFC definitions (X.509, CRL, CSR, CMS,
 * PKCS#1/#8, CMP PKIMessage, ...), hex dump with linked hover highlighting, and the Base64 form. Decoding happens
 * in the browser, synchronously. Remount it (change its `key`) to reset the chosen type and collapsed nodes.
 */
export function Asn1Viewer({
  data,
  defaultType = ASN1_TYPE_AUTO,
  showHexDump = true,
  showBase64 = false,
  height = '32rem',
  emptyMessage = 'No ASN.1 payload available.',
  className,
}: Readonly<Asn1ViewerProps>): JSX.Element {
  // Several viewers can share a page (one per CMP message), so the switch ids must be unique.
  const idPrefix = useId();
  const [type, setType] = useState(defaultType);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set());
  const [hovered, setHovered] = useState<ByteRange | null>(null);
  const [colorsEnabled, setColorsEnabled] = useState(true);
  const [mergedView, setMergedView] = useState(false);
  const [highlightParent, setHighlightParent] = useState(false);
  const [advancedLegend, setAdvancedLegend] = useState(false);
  // Null unless the experimental browser terminal is enabled (EXPERIMENTAL_WBTERM): then OpenSSL gets its own tab.
  const runBackground = useBackgroundCommand();
  const [detailsView, setDetailsView] = useState<DetailsView>(showHexDump ? 'hex' : 'openssl');

  const { bytes, error: inputError } = useMemo(() => resolveBytes(data), [data]);
  const { decoded, error: decodeError } = useMemo(() => {
    if (!bytes) return { decoded: null, error: null };
    try {
      return { decoded: decodeAsn1(bytes, type), error: null };
    } catch (error) {
      return { decoded: null, error: error instanceof Error ? error.message : 'The data is not valid ASN.1.' };
    }
  }, [bytes, type]);
  const detailsViews: DetailsView[] = [...(showHexDump ? ['hex' as const] : []), ...(runBackground ? ['openssl' as const] : [])];
  const openSsl = useOpenSslInspection(decoded, runBackground, detailsView === 'openssl' && detailsViews.includes('openssl'));
  const tagOffsets = useMemo(() => (decoded ? collectTagOffsets(decoded.root) : new Set<number>()), [decoded]);

  const toggle = useCallback((id: string) => {
    setCollapsed(previous => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const hover = useCallback((range: ByteRange | null) => {
    setHovered(previous => (
      previous?.start === range?.start && previous?.end === range?.end ? previous : range
    ));
  }, []);

  const hoverByte = useCallback((offset: number | null) => {
    if (offset === null || !decoded) {
      hover(null);
      return;
    }
    const node = findNodeAt(decoded.root, offset);
    hover(node ? { start: node.start, end: node.end } : { start: offset, end: offset + 1 });
  }, [decoded, hover]);

  if (!data) {
    return <p className={cn('px-4 py-3 text-sm text-muted-foreground', className)}>{emptyMessage}</p>;
  }

  const error = inputError ?? decodeError;
  if (error || !decoded) {
    return (
      <Alert variant="destructive" className={className}>
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>Decoding error</AlertTitle>
        <AlertDescription>{error ?? 'The data is not valid ASN.1.'}</AlertDescription>
      </Alert>
    );
  }

  const scrollStyle = { maxHeight: height };
  const autoLabel = decoded.type && type === ASN1_TYPE_AUTO
    ? `Auto-detect: ${decoded.type.description}`
    : 'Auto-detect';
  const viewToggles = [
    { id: 'colors', label: 'Colors', checked: colorsEnabled, onChange: setColorsEnabled },
    { id: 'merged-view', label: 'Merged view', checked: mergedView, onChange: setMergedView },
    { id: 'highlight-parent', label: 'Highlight parent', checked: highlightParent, onChange: setHighlightParent },
  ];

  return (
    <div className={cn('space-y-4', className)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          <Select value={type} onValueChange={setType}>
            <SelectTrigger className="h-8 w-auto min-w-[14rem] text-xs" aria-label="ASN.1 type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ASN1_TYPE_AUTO}>{autoLabel}</SelectItem>
              <SelectItem value={ASN1_TYPE_NONE}>No type (raw structure)</SelectItem>
              {ASN1_KNOWN_TYPES.map(description => (
                <SelectItem key={description} value={description}>{typeOptionLabel(description, decoded)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {viewToggles.map(({ id, label, checked, onChange }) => (
            <div key={id} className="flex items-center gap-2">
              <Switch id={`${idPrefix}-${id}`} checked={checked} onCheckedChange={onChange} />
              <Label htmlFor={`${idPrefix}-${id}`} className="text-sm">{label}</Label>
            </div>
          ))}
          <ASN1ColorLegend advancedMode={advancedLegend} onAdvancedModeChange={setAdvancedLegend} />
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => copyToClipboard(decoded.structure)}>
            <Copy className="h-4 w-4" />
            Copy structure
          </Button>
          <Button
            variant="outline"
            size="sm"
            title="Download the structure as text"
            onClick={() => downloadBlob(decoded.structure, 'asn1-structure.txt', 'text/plain')}
          >
            <Download className="h-4 w-4" />
            Save .txt
          </Button>
          <Button
            variant="outline"
            size="sm"
            title="Download the DER bytes"
            onClick={() => downloadBlob(new Uint8Array(decoded.bytes), 'asn1.der', 'application/octet-stream')}
          >
            <Download className="h-4 w-4" />
            Save .der
          </Button>
        </div>
      </div>

      {decoded.trailingBytes > 0 && (
        <Alert variant="warning">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Trailing data</AlertTitle>
          <AlertDescription>
            {plural(decoded.trailingBytes, 'byte')} after the top-level element {decoded.trailingBytes === 1 ? 'was' : 'were'} not decoded.
          </AlertDescription>
        </Alert>
      )}

      <div className={cn('grid grid-cols-1 gap-4', detailsViews.length > 0 && 'lg:grid-cols-2')}>
        <ASN1Panel
          icon={ListTree}
          title="Structure"
          description={structureDescription(decoded)}
          bodyClassName="bg-muted/10"
          actions={
            <>
              <Button variant="ghost" size="sm" onClick={() => setCollapsed(new Set())}>
                <ChevronDown className="h-3.5 w-3.5" />
                Expand all
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setCollapsed(new Set(collectParentIds(decoded.root)))}>
                <ChevronRight className="h-3.5 w-3.5" />
                Collapse all
              </Button>
            </>
          }
        >
          <div className="overflow-auto p-3" style={scrollStyle}>
            <TreeRow
              node={decoded.root}
              depth={0}
              bytes={decoded.bytes}
              collapsed={collapsed}
              onToggle={toggle}
              hovered={hovered}
              onHover={hover}
              mergedView={mergedView}
              highlightParent={highlightParent}
              colorsEnabled={colorsEnabled}
            />
          </div>
        </ASN1Panel>

        {detailsViews.length > 0 && (
          <DetailsPanel
            views={detailsViews}
            view={detailsViews.includes(detailsView) ? detailsView : detailsViews[0]}
            onViewChange={setDetailsView}
            height={height}
            openSsl={openSsl}
            hexDump={
              <HexDump
                bytes={decoded.bytes}
                tagOffsets={tagOffsets}
                hovered={hovered}
                onHoverByte={hoverByte}
                colorsEnabled={colorsEnabled}
              />
            }
            onCopyHex={() => {
              void copyToClipboard(toHex(decoded.bytes, 0, decoded.bytes.length));
            }}
          />
        )}
      </div>

      {showBase64 && (
        <ASN1Panel
          icon={FileText}
          title="Base64"
          bodyClassName="bg-muted/10 p-3"
          actions={
            <Button variant="ghost" size="sm" onClick={() => copyToClipboard(bytesToBase64(decoded.bytes))}>
              <Copy className="h-3.5 w-3.5" />
              Copy
            </Button>
          }
        >
          <pre className="max-h-32 overflow-auto whitespace-pre-wrap break-all font-mono text-xs leading-tight text-foreground">
            {bytesToBase64(decoded.bytes)}
          </pre>
        </ASN1Panel>
      )}
    </div>
  );
}
