import { describe, it, expect, vi } from 'vitest';
import { VALID_RSA_CERT_PEM } from '@/lib/test-utils/fixtures/certificates';
import { CMP_IR_B64, CRL_B64, CSR_B64 } from '@/lib/test-utils/fixtures/asn1';
import { ASN1_TYPE_NONE, decodeAsn1, decodeBase64Der, inputToBytes } from './asn1-decode';
import { MAX_OPENSSL_INSPECT_BYTES, openSslInspection, runOpenSslInspection } from './asn1-openssl';

const inspect = (bytes: Uint8Array, type?: string) => openSslInspection(decodeAsn1(bytes, type));

describe('openSslInspection', () => {
  it.each([
    ['certificate', inputToBytes(VALID_RSA_CERT_PEM), 'openssl x509 -inform DER -noout -text'],
    ['CSR', decodeBase64Der(CSR_B64)!, 'openssl req -inform DER -noout -text'],
    ['CRL', decodeBase64Der(CRL_B64)!, 'openssl crl -inform DER -noout -text'],
    ['CMP message', decodeBase64Der(CMP_IR_B64)!, 'openssl asn1parse -inform DER -i'],
  ])('picks the OpenSSL command for a %s', (_name, bytes, command) => {
    expect(inspect(bytes)).toMatchObject({ available: true, command });
  });

  it('falls back to asn1parse without a type', () => {
    expect(inspect(inputToBytes(VALID_RSA_CERT_PEM), ASN1_TYPE_NONE)).toEqual({
      available: true,
      command: 'openssl asn1parse -inform DER -i',
      tool: 'openssl asn1parse',
    });
  });

  it('never inspects private keys', () => {
    // The decision follows the applied type, so forcing a private-key type in the selector is enough.
    const bytes = decodeBase64Der(CSR_B64)!;
    expect(inspect(bytes, 'PKCS#8 private key')).toMatchObject({ available: false, reason: expect.stringMatching(/private keys/i) });
    expect(inspect(bytes, 'PKCS#1 RSA private key')).toMatchObject({ available: false });
  });

  it('refuses data above the size limit', () => {
    // OCTET STRING with a 4-byte length, just over the limit.
    const length = MAX_OPENSSL_INSPECT_BYTES;
    const bytes = new Uint8Array(6 + length);
    bytes.set([0x04, 0x84, (length >>> 24) & 0xff, (length >>> 16) & 0xff, (length >>> 8) & 0xff, length & 0xff]);
    expect(inspect(bytes)).toMatchObject({ available: false, reason: expect.stringMatching(/too large/i) });
  });
});

// Minimal DER builder for key-shaped structures: the tests never carry real key material.
const der = (tag: number, ...parts: Uint8Array[]): Uint8Array => {
  const body = new Uint8Array(parts.reduce((size, part) => size + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    body.set(part, offset);
    offset += part.length;
  }
  const length = body.length < 0x80 ? [body.length] : [0x81, body.length];
  return Uint8Array.of(tag, ...length, ...body);
};
const hex = (value: string) => Uint8Array.from(value.match(/../g)!, byte => Number.parseInt(byte, 16));
const SEQUENCE = 0x30;
const integer = (value: number) => der(0x02, Uint8Array.of(value));
const octets = (size: number) => der(0x04, new Uint8Array(size).fill(0x11));
const EC_PUBLIC_KEY = der(0x06, hex('2a8648ce3d0201'));
const PRIME256V1 = der(0x06, hex('2a8648ce3d030107'));
const PBES2 = der(0x06, hex('2a864886f70d01050d'));

const SEC1_KEY = der(SEQUENCE, integer(1), octets(32), der(0xa0, PRIME256V1));
const KEYS: [string, Uint8Array][] = [
  ['SEC1 EC private key', SEC1_KEY],
  ['PKCS#1 RSA private key', der(SEQUENCE, ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map(integer))],
  ['PKCS#8 private key', der(SEQUENCE, integer(0), der(SEQUENCE, EC_PUBLIC_KEY, PRIME256V1), der(0x04, SEC1_KEY))],
  ['PKCS#8 encrypted private key', der(SEQUENCE, der(SEQUENCE, PBES2, der(SEQUENCE)), octets(48))],
];
const PUBLIC_KEY = der(SEQUENCE, der(SEQUENCE, EC_PUBLIC_KEY, PRIME256V1), der(0x03, Uint8Array.of(0, 4, ...new Uint8Array(64))));

describe('private keys', () => {
  describe.each([['auto-detect', undefined], ['no type', ASN1_TYPE_NONE]])('with %s', (_mode, type) => {
    it.each(KEYS)('refuses a %s', (_name, bytes) => {
      expect(inspect(bytes, type)).toMatchObject({ available: false, reason: expect.stringMatching(/private key/i) });
    });

    it.each([
      ['public key', PUBLIC_KEY],
      ['certificate', inputToBytes(VALID_RSA_CERT_PEM)],
      ['CSR', decodeBase64Der(CSR_B64)!],
      ['CRL', decodeBase64Der(CRL_B64)!],
      ['CMP message', decodeBase64Der(CMP_IR_B64)!],
    ])('still inspects a %s', (_name, bytes) => {
      expect(inspect(bytes, type)).toMatchObject({ available: true });
    });
  });
});

describe('runOpenSslInspection', () => {
  const bytes = decodeBase64Der(CMP_IR_B64)!;
  const command = 'openssl asn1parse -inform DER -i';

  it('pipes the DER as Base64 on stdin into OpenSSL and returns its output', async () => {
    const run = vi.fn(async () => ({ exitCode: 0, stdout: '    0:d=0  hl=4 l= 421 cons: SEQUENCE\n\n', stderr: '' }));
    await expect(runOpenSslInspection(run, command, bytes)).resolves.toEqual({
      command,
      output: '    0:d=0  hl=4 l= 421 cons: SEQUENCE',
    });
    expect(run).toHaveBeenCalledWith('/bin/sh', ['-c', `base64 -d | ${command}`], `${CMP_IR_B64}\n`);
  });

  it('throws with OpenSSL error output', async () => {
    const run = vi.fn(async () => ({ exitCode: 1, stdout: '', stderr: 'Could not read certificate\n' }));
    await expect(runOpenSslInspection(run, command, bytes)).rejects.toThrow('Could not read certificate');
  });

  it('reports the exit code when OpenSSL fails silently', async () => {
    const run = vi.fn(async () => ({ exitCode: 2, stdout: '', stderr: '' }));
    await expect(runOpenSslInspection(run, command, bytes)).rejects.toThrow('OpenSSL failed (exit code 2).');
  });
});
