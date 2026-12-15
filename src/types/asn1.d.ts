// Type declarations for @lapo/asn1js
declare module '@lapo/asn1js' {
  export class Stream {
    constructor(enc: string | Uint8Array | number[], pos?: number);
    get(pos?: number): number;
    hexDump(start: number, end: number, type?: string): string;
    b64Dump(start: number, end: number, type?: string): string;
    pos: number;
    enc: string | Uint8Array | number[];
    length: number;
  }

  export interface ASN1Tag {
    tagClass: number;
    tagConstructed: boolean;
    tagNumber: number;
    isUniversal(): boolean;
  }

  /** Set on every node by `Defs.match()`: the matched ASN.1 definition. */
  export interface ASN1Definition {
    /** Field name in the parent definition, e.g. `tbsCertificate`; CHOICE alternatives are appended. */
    id?: string;
    /** Type name of the definition, e.g. `TBSCertificate`. */
    name?: string;
    /** Set when the encoded type does not match the definition. */
    mismatch?: number;
    description?: string;
  }

  export class ASN1 {
    constructor(stream: Stream, header: number, length: number, tag: ASN1Tag, tagLen: number, sub: ASN1[] | null);
    static decode(stream: Stream | Uint8Array, offset?: number, type?: any): ASN1;
    static decodeInternal(stream: Stream, options: { type: typeof ASN1; maxDepth: number }, depth: number): ASN1;
    toPrettyString(indent?: string): string;
    toHexString(type?: string): string;
    toB64String(type?: string): string;
    content(maxLength?: number): string | null;
    typeName(): string;
    posStart(): number;
    posContent(): number;
    posEnd(): number;
    stream: Stream;
    header: number;
    length: number;
    tag: ASN1Tag;
    tagLen: number;
    sub: ASN1[] | null;
    def?: ASN1Definition;
  }
}

declare module '@lapo/asn1js/defs.js' {
  import type { ASN1 } from '@lapo/asn1js';

  export interface ASN1CommonType {
    description: string;
    name: string;
    module: { oid: string; name: string; source: string };
  }

  export interface ASN1MatchStats {
    total: number;
    recognized: number;
  }

  export class Defs {
    static commonTypes: ASN1CommonType[];
    static match(value: ASN1, def: ASN1CommonType): ASN1MatchStats;
  }
}

declare module '@lapo/asn1js/hex.js' {
  export class Hex {
    static decode(hexString: string): Uint8Array;
    static encode(bytes: Uint8Array): string;
  }
}

declare module '@lapo/asn1js/base64.js' {
  export class Base64 {
    static decode(base64String: string): Uint8Array;
    static encode(bytes: Uint8Array): string;
  }
}
