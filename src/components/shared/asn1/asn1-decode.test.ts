import { describe, it, expect } from 'vitest';
import { VALID_RSA_CERT_PEM } from '@/lib/test-utils/fixtures/certificates';
import { CMP_IR_B64, CRL_B64, CSR_B64 } from '@/lib/test-utils/fixtures/asn1';
import {
  ASN1_KNOWN_TYPES,
  ASN1_TYPE_NONE,
  MAX_ASN1_NODES,
  bytesToBase64,
  collectParentIds,
  decodeAsn1,
  decodeBase64Der,
  findNodeAt,
  inputToBytes,
  type Asn1Node,
} from './asn1-decode';

const SMALL = new Uint8Array([0x30, 0x03, 0x02, 0x01, 0x05]);

const fromB64 = (b64: string) => decodeBase64Der(b64)!;
const childByField = (node: Asn1Node, field: string) => node.children.find(child => child.field === field);

describe('inputToBytes', () => {
  it('decodes hex with spaces, newlines and colons', () => {
    expect(inputToBytes('30 03\n02:01:05')).toEqual(SMALL);
  });

  it('decodes Base64 and Base64url', () => {
    expect(inputToBytes('MAMCAQU=')).toEqual(SMALL);
    expect(inputToBytes('MAQCAoD_')).toEqual(new Uint8Array([0x30, 0x04, 0x02, 0x02, 0x80, 0xff]));
  });

  it('decodes the first block of a PEM bundle', () => {
    const pem = '-----BEGIN A-----\nMAMCAQU=\n-----END A-----\n-----BEGIN B-----\nMAA=\n-----END B-----\n';
    expect(inputToBytes(pem)).toEqual(SMALL);
  });

  it('rejects empty, truncated PEM, odd-length hex and unrecognised text', () => {
    expect(() => inputToBytes('  ')).toThrow(/no data/i);
    expect(() => inputToBytes('-----BEGIN CERTIFICATE-----\nMAA=')).toThrow(/END/);
    expect(() => inputToBytes('300')).toThrow(/odd/);
    expect(() => inputToBytes('hello, world!')).toThrow(/unrecognized/i);
  });
});

describe('decodeBase64Der / bytesToBase64', () => {
  it('round-trips', () => {
    expect(decodeBase64Der('MAMC AQU=')).toEqual(SMALL);
    expect(bytesToBase64(SMALL)).toBe('MAMCAQU=');
  });

  it('returns null for empty or malformed input', () => {
    expect(decodeBase64Der(null)).toBeNull();
    expect(decodeBase64Der('')).toBeNull();
    expect(decodeBase64Der('%%%')).toBeNull();
  });
});

describe('decodeAsn1', () => {
  it('detects a CMP PKIMessage and names its fields', () => {
    const decoded = decodeAsn1(fromB64(CMP_IR_B64));
    expect(decoded.type?.description).toBe('CMP PKI Message');
    expect(decoded.root.defName).toBe('PKIMessage');

    const header = childByField(decoded.root, 'header')!;
    expect(header.defName).toBe('PKIHeader');
    expect(childByField(header, 'pvno')?.value).toBe('2');
    expect(childByField(header, 'protectionAlg')).toBeDefined();
    expect(decoded.structure).toMatch(/^PKIMessage SEQUENCE/);
  });

  it.each([
    ['X.509 certificate', inputToBytes(VALID_RSA_CERT_PEM), 'tbsCertificate'],
    ['PKCS#10 certification request', fromB64(CSR_B64), 'certificationRequestInfo'],
    ['X.509 certificate revocation list', fromB64(CRL_B64), 'tbsCertList'],
  ])('detects a %s', (description, bytes, firstField) => {
    const decoded = decodeAsn1(bytes);
    expect(decoded.type?.description).toBe(description);
    expect(decoded.candidates[0].description).toBe(description);
    expect(decoded.root.children[0].field).toBe(firstField);
  });

  it('does not force a type onto a tiny structure', () => {
    const decoded = decodeAsn1(new Uint8Array([0x30, 0x06, 0x02, 0x01, 0x05, 0x01, 0x01, 0xff]));
    expect(decoded.type).toBeNull();
    expect(decoded.root.children.every(child => child.field === undefined)).toBe(true);
    expect(decoded.candidates.length).toBe(ASN1_KNOWN_TYPES.length);
  });

  it('skips definitions with ASN1_TYPE_NONE', () => {
    const decoded = decodeAsn1(fromB64(CMP_IR_B64), ASN1_TYPE_NONE);
    expect(decoded.type).toBeNull();
    expect(decoded.candidates).toEqual([]);
    expect(decoded.root.children[0].field).toBeUndefined();
    expect(decoded.structure).toMatch(/^SEQUENCE/);
  });

  it('applies an explicitly chosen type even when it is a poor match', () => {
    const decoded = decodeAsn1(fromB64(CMP_IR_B64), 'X.509 certificate');
    expect(decoded.type?.description).toBe('X.509 certificate');
    expect(decoded.root.children[0].field).toBe('tbsCertificate');
  });

  it('reports exact byte ranges and value previews', () => {
    const { root } = decodeAsn1(SMALL);
    expect(root).toMatchObject({ typeName: 'SEQUENCE', tag: 0x30, start: 0, contentStart: 2, end: 5, constructed: true });
    expect(root.children[0]).toMatchObject({ typeName: 'INTEGER', start: 2, contentStart: 4, end: 5, value: '5', id: '0.0' });
  });

  it('splits OID previews into the dotted value and its name', () => {
    const { root } = decodeAsn1(new Uint8Array([0x06, 0x03, 0x55, 0x04, 0x03]));
    expect(root.typeName).toBe('OBJECT IDENTIFIER');
    expect(root.value).toBe('2.5.4.3');
    expect(root.detail).toMatch(/commonName/);
  });

  it('counts trailing bytes', () => {
    expect(decodeAsn1(new Uint8Array([...SMALL, 0x00, 0x00])).trailingBytes).toBe(2);
  });

  it('throws on bytes that are not ASN.1', () => {
    expect(() => decodeAsn1(new Uint8Array([0x30, 0x10, 0x02]))).toThrow();
    expect(() => decodeAsn1(new Uint8Array())).toThrow(/no data/i);
  });

  it('limits parser work for wide and encapsulated structures before building the tree', () => {
    const body = new Uint8Array(MAX_ASN1_NODES * 3);
    for (let i = 0; i < body.length; i += 3) body.set([0x02, 0x01, 0x00], i);
    const header = (tag: number) => [tag, 0x82, body.length >> 8, body.length & 0xff];
    for (const tag of [0x30, 0x04]) {
      expect(() => decodeAsn1(new Uint8Array([...header(tag), ...body]), ASN1_TYPE_NONE)).toThrow(/too complex/i);
    }
    const indefinite = new Uint8Array([0x30, 0x80, ...body, 0x00, 0x00]);
    expect(() => decodeAsn1(indefinite)).toThrow(/too complex/i);
  });

  it('accepts a structure within the element limit', () => {
    const body = new Uint8Array((MAX_ASN1_NODES - 1) * 3);
    for (let i = 0; i < body.length; i += 3) body.set([0x02, 0x01, 0x00], i);
    const bytes = new Uint8Array([0x30, 0x82, body.length >> 8, body.length & 0xff, ...body]);
    expect(decodeAsn1(bytes, ASN1_TYPE_NONE).root.children).toHaveLength(MAX_ASN1_NODES - 1);
  });
});

describe('tree helpers', () => {
  // SEQUENCE { SEQUENCE { INTEGER 5 }, NULL }
  const { root } = decodeAsn1(new Uint8Array([0x30, 0x07, 0x30, 0x03, 0x02, 0x01, 0x05, 0x05, 0x00]));

  it('finds the innermost node at a byte offset', () => {
    expect(findNodeAt(root, 0)?.id).toBe('0');
    expect(findNodeAt(root, 6)?.id).toBe('0.0.0');
    expect(findNodeAt(root, 8)?.id).toBe('0.1');
    expect(findNodeAt(root, 9)).toBeNull();
  });

  it('collects the ids of nodes with children', () => {
    expect(collectParentIds(root)).toEqual(['0', '0.0']);
  });
});
