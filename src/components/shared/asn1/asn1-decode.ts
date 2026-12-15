import { ASN1, Stream } from '@lapo/asn1js';
import { Defs, type ASN1CommonType } from '@lapo/asn1js/defs.js';
import { Hex } from '@lapo/asn1js/hex.js';
import { Base64 } from '@lapo/asn1js/base64.js';

/** Pick the best-matching known type (the default). */
export const ASN1_TYPE_AUTO = 'auto';
/** Decode without any type definition: plain TLV structure, no field names. */
export const ASN1_TYPE_NONE = 'none';

/**
 * Below this share of recognised nodes, auto-detection reports no type instead of forcing field names onto data
 * that is probably something else (a real certificate scores ~0.8, a CMP PKIMessage ~0.7).
 */
const MIN_AUTO_MATCH = 0.5;
/** A tiny structure (SEQUENCE { INTEGER, BOOLEAN }) matches most definitions by chance; require some evidence. */
const MIN_AUTO_RECOGNIZED = 5;
/** Longest value preview kept per node; large strings and blobs are cut by asn1js. */
const MAX_PREVIEW = 256;
/** Bound parser work and the number of rows the viewer can create, including encapsulated content. */
export const MAX_ASN1_NODES = 3000;

/** Descriptions of the types asn1js has definitions for (X.509, CRL, CSR, CMS, PKCS#1/#8, CMP, ...). */
export const ASN1_KNOWN_TYPES: readonly string[] = Defs.commonTypes.map(type => type.description);

export interface Asn1TypeCandidate {
  description: string;
  /** Share of nodes the definition recognised, 0..1. */
  match: number;
}

export interface Asn1Node {
  /** Path from the root ("0", "0.1", ...): stable across re-renders of the same data. */
  id: string;
  /** Universal type name with spaces ("OBJECT IDENTIFIER") or the tag ("[0]", "Application_1"). */
  typeName: string;
  /** Field name from the matched definition, e.g. "tbsCertificate". */
  field?: string;
  /** Type name from the matched definition when it adds something, e.g. "TBSCertificate". */
  defName?: string;
  /** The encoded type does not match the definition. */
  mismatch: boolean;
  /** Identifier octet. */
  tag: number;
  /** Offset of the identifier octet. */
  start: number;
  /** Offset of the first content octet (start + header). */
  contentStart: number;
  /** Offset just past the element. */
  end: number;
  constructed: boolean;
  /** Primitive OCTET/BIT STRING whose content is itself DER (shown as children). */
  encapsulates: boolean;
  /** First line of asn1js's value preview (an OID, a number, a string, "(3 elem)"). */
  value?: string;
  /** Remaining preview lines joined (OID name and description, bit/byte dumps). */
  detail?: string;
  children: Asn1Node[];
}

export interface Asn1Decoded {
  bytes: Uint8Array;
  root: Asn1Node;
  /** asn1js pretty print of the tree, with field names when a type was applied. */
  structure: string;
  /** Known types ranked by match, best first; empty when decoding with ASN1_TYPE_NONE. */
  candidates: Asn1TypeCandidate[];
  /** Type whose field names were applied, or null. */
  type: Asn1TypeCandidate | null;
  /** Bytes after the top-level element; asn1js ignores them. */
  trailingBytes: number;
}

const PEM_BLOCK = /-----BEGIN ([^-\r\n]+)-----([\s\S]*?)-----END \1-----/;
const HEX_ONLY = /^[0-9A-Fa-f\s:]+$/;
const BASE64_ONLY = /^[A-Za-z0-9+/=_\-\s]+$/;

/**
 * Turns pasted text into DER bytes. Accepts PEM (the first block when there are several), hex (spaces, newlines and
 * colons allowed) and Base64 or Base64url.
 */
export function inputToBytes(input: string): Uint8Array {
  const text = input.trim();
  if (!text) throw new Error('No data to decode.');

  const pem = PEM_BLOCK.exec(text);
  if (pem) return Base64.decode(pem[2].replace(/\s/g, ''));
  if (text.includes('-----BEGIN')) throw new Error('Incomplete PEM block: no matching -----END line.');

  if (HEX_ONLY.test(text)) {
    const hex = text.replace(/[\s:]/g, '');
    if (hex.length % 2 !== 0) throw new Error('Hex input has an odd number of digits.');
    return Hex.decode(hex);
  }
  if (BASE64_ONLY.test(text)) {
    return Base64.decode(text.replace(/\s/g, '').replace(/-/g, '+').replace(/_/g, '/'));
  }
  throw new Error('Unrecognized input: expected PEM, hex or Base64.');
}

/**
 * Decodes a base64-encoded DER blob (as the API returns CMP messages). Returns null on empty or malformed input, which
 * consumers treat as "nothing to show" rather than an error.
 */
export function decodeBase64Der(value: string | null | undefined): Uint8Array | null {
  if (!value) return null;
  try {
    const binary = atob(value.replace(/\s+/g, ''));
    return Uint8Array.from(binary, char => char.codePointAt(0) ?? 0);
  } catch {
    return null;
  }
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCodePoint(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function clearDefinitions(asn1: ASN1): void {
  asn1.def = undefined;
  asn1.sub?.forEach(clearDefinitions);
}

function previewLines(asn1: ASN1): string[] {
  try {
    return (asn1.content(MAX_PREVIEW) ?? '').split('\n').map(line => line.trim()).filter(Boolean);
  } catch {
    return [];
  }
}

function toNode(asn1: ASN1, bytes: Uint8Array, id: string): Asn1Node {
  const typeName = asn1.typeName().replace(/_/g, ' ');
  const def = asn1.def;
  const [value, ...detail] = previewLines(asn1);
  const constructed = asn1.tag.tagConstructed;
  return {
    id,
    typeName,
    field: def?.id || undefined,
    defName: def?.name && def.name !== typeName ? def.name : undefined,
    mismatch: Boolean(def?.mismatch),
    tag: bytes[asn1.posStart()],
    start: asn1.posStart(),
    contentStart: asn1.posContent(),
    end: asn1.posEnd(),
    constructed,
    encapsulates: !constructed && asn1.sub !== null,
    value,
    detail: detail.length ? detail.join(' · ') : undefined,
    children: (asn1.sub ?? []).map((sub, index) => toNode(sub, bytes, `${id}.${index}`)),
  };
}

interface RankedType {
  candidate: Asn1TypeCandidate;
  def: ASN1CommonType;
  recognized: number;
}

function rankTypes(asn1: ASN1): RankedType[] {
  return Defs.commonTypes
    .map(def => {
      const stats = Defs.match(asn1, def);
      return {
        def,
        recognized: stats.recognized,
        candidate: { description: def.description, match: stats.total ? stats.recognized / stats.total : 0 },
      };
    })
    .sort((a, b) => b.candidate.match - a.candidate.match);
}

/**
 * Parses DER/BER bytes and, unless `type` is ASN1_TYPE_NONE, names the fields with asn1js's RFC definitions: the best
 * match for ASN1_TYPE_AUTO (when it is convincing enough), or the type whose description is `type`. Throws when the
 * bytes are not valid ASN.1.
 */
export function decodeAsn1(bytes: Uint8Array, type: string = ASN1_TYPE_AUTO): Asn1Decoded {
  if (bytes.length === 0) throw new Error('No data to decode.');
  let count = 0;
  let exceeded = false;
  const speculative: boolean[] = [];
  const tooComplex = () => new Error(`The ASN.1 data is too complex to decode here (limit: ${MAX_ASN1_NODES} elements).`);
  // asn1js calls the supplied type recursively, including while probing embedded BIT/OCTET STRINGs.
  class LimitedASN1 extends ASN1 {
    static override decodeInternal(stream: Stream, options: { type: typeof ASN1; maxDepth: number }, depth: number): ASN1 {
      // EOC cannot be content of a definite-length encapsulated string. asn1js normally notices only
      // after parsing all its children, which can waste the budget on an ordinary zero-filled string.
      if (speculative[depth - 1] && bytes[stream.pos] === 0 && bytes[stream.pos + 1] === 0) {
        throw new Error('EOC is not valid encapsulated content.');
      }
      if (++count > MAX_ASN1_NODES) {
        exceeded = true;
        throw tooComplex();
      }
      const tag = bytes[stream.pos];
      speculative[depth] = (tag === 0x03 || tag === 0x04) && bytes[stream.pos + 1] !== 0x80;
      try {
        return ASN1.decodeInternal(stream, options, depth);
      } finally {
        speculative.length = depth;
      }
    }
  }
  let asn1: ASN1;
  try {
    asn1 = LimitedASN1.decodeInternal(new Stream(bytes, 0), { type: LimitedASN1, maxDepth: 100 }, 0);
  } catch (error) {
    if (exceeded) throw tooComplex();
    throw error;
  }
  // The library deliberately swallows errors from speculative encapsulated-content parsing.
  if (exceeded) throw tooComplex();

  let candidates: Asn1TypeCandidate[] = [];
  let applied: Asn1TypeCandidate | null = null;
  if (type !== ASN1_TYPE_NONE) {
    const ranked = rankTypes(asn1);
    candidates = ranked.map(entry => entry.candidate);
    const chosen = type === ASN1_TYPE_AUTO
      ? ranked.find(entry => entry.candidate.match >= MIN_AUTO_MATCH && entry.recognized >= MIN_AUTO_RECOGNIZED)
      : ranked.find(entry => entry.candidate.description === type);
    if (chosen) {
      Defs.match(asn1, chosen.def);
      applied = chosen.candidate;
    }
  }
  // Ranking leaves the last tried definition on the nodes.
  if (!applied) clearDefinitions(asn1);

  return {
    bytes,
    root: toNode(asn1, bytes, '0'),
    structure: asn1.toPrettyString(),
    candidates,
    type: applied,
    trailingBytes: Math.max(0, bytes.length - asn1.posEnd()),
  };
}

/** Innermost node whose bytes include `position`, or null. */
export function findNodeAt(node: Asn1Node, position: number): Asn1Node | null {
  if (position < node.start || position >= node.end) return null;
  for (const child of node.children) {
    const match = findNodeAt(child, position);
    if (match) return match;
  }
  return node;
}

/** Ids of every node that has children. */
export function collectParentIds(node: Asn1Node, ids: string[] = []): string[] {
  if (node.children.length) {
    ids.push(node.id);
    node.children.forEach(child => collectParentIds(child, ids));
  }
  return ids;
}
