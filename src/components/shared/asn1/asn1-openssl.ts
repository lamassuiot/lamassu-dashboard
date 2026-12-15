import type { BackgroundCommand } from '@/components/terminal/background';
import { bytesToBase64, type Asn1Decoded, type Asn1Node } from './asn1-decode';

/** Larger inputs are refused: OpenSSL's text dump of a big CRL would be slow and huge. */
export const MAX_OPENSSL_INSPECT_BYTES = 1024 * 1024;

/** OpenSSL command (reading DER on stdin) that prints each known type; anything else gets `asn1parse`. */
const OPENSSL_BY_TYPE: Record<string, string> = {
  'X.509 certificate': 'openssl x509 -inform DER -noout -text',
  'X.509 public key info': 'openssl pkey -pubin -inform DER -noout -text',
  'X.509 certificate revocation list': 'openssl crl -inform DER -noout -text',
  'CMS / PKCS#7 envelope': 'openssl cms -cmsout -inform DER -noout -print',
  'PKCS#10 certification request': 'openssl req -inform DER -noout -text',
  'Time Stamp Request': 'openssl ts -query -in /dev/stdin -text',
};

const ASN1PARSE = 'openssl asn1parse -inform DER -i';

/** Types never sent to OpenSSL: its output would print the private key in the page. */
const PRIVATE_KEY_TYPES = new Set(['PKCS#1 RSA private key', 'PKCS#8 private key', 'PKCS#8 encrypted private key']);
/** Encryption schemes of EncryptedPrivateKeyInfo: PKCS#5 PBES1 and PBES2, and the PKCS#12 PBE algorithms. */
const PBE_SCHEME_OID_PREFIXES = ['1.2.840.113549.1.5.', '1.2.840.113549.1.12.1.'];

const isInteger = (node: Asn1Node | undefined) => node?.typeName === 'INTEGER';

/**
 * Top-level shape of the private-key formats, so a key is caught without a type applied and in SEC1, which asn1js has
 * no definition for:
 * - PKCS#1 RSAPrivateKey: version and eight more INTEGERs;
 * - SEC1 ECPrivateKey: version 1, then the key as an OCTET STRING;
 * - PKCS#8 PrivateKeyInfo / OneAsymmetricKey: version 0 or 1, AlgorithmIdentifier, then the key as an OCTET STRING;
 * - PKCS#8 EncryptedPrivateKeyInfo: a PBE scheme AlgorithmIdentifier, then the encrypted key.
 */
function hasPrivateKeyShape(root: Asn1Node): boolean {
  if (root.typeName !== 'SEQUENCE') return false;
  const [first, second, third] = root.children;
  if (first?.typeName === 'SEQUENCE' && second?.typeName === 'OCTET STRING') {
    const algorithm = first.children[0];
    return algorithm?.typeName === 'OBJECT IDENTIFIER'
      && PBE_SCHEME_OID_PREFIXES.some(prefix => algorithm.value?.startsWith(prefix));
  }
  if (!isInteger(first)) return false;
  if (root.children.length >= 9 && root.children.slice(0, 9).every(isInteger)) return true;
  if (first.value === '1' && second?.typeName === 'OCTET STRING') return true;
  return (first.value === '0' || first.value === '1') && second?.typeName === 'SEQUENCE' && third?.typeName === 'OCTET STRING';
}

/**
 * Whether the bytes are a private key, independently of the type the viewer applied: with "No type", or a format
 * asn1js does not know, the key would otherwise reach OpenSSL.
 */
export function looksLikePrivateKey(decoded: Asn1Decoded): boolean {
  const applied = decoded.type?.description;
  if (applied && PRIVATE_KEY_TYPES.has(applied)) return true;
  return hasPrivateKeyShape(decoded.root);
}

export type OpenSslInspection =
  | { available: true; command: string; tool: string }
  | { available: false; reason: string };

export interface OpenSslResult {
  command: string;
  output: string;
}

/** The OpenSSL command for the type the viewer applied, or why there is none. */
export function openSslInspection(decoded: Asn1Decoded): OpenSslInspection {
  if (decoded.bytes.length > MAX_OPENSSL_INSPECT_BYTES) {
    return { available: false, reason: `The data is over ${MAX_OPENSSL_INSPECT_BYTES / 1024 / 1024} MiB, too large for OpenSSL here.` };
  }
  if (looksLikePrivateKey(decoded)) {
    return { available: false, reason: 'This looks like a private key; private keys are not sent to OpenSSL.' };
  }
  const type = decoded.type?.description;
  const command = (type && OPENSSL_BY_TYPE[type]) || ASN1PARSE;
  return { available: true, command, tool: command.split(' ').slice(0, 2).join(' ') };
}

/**
 * Runs `command` in the background terminal on the decoded bytes and returns what OpenSSL printed. The DER goes in on
 * stdin as Base64 (the background runner takes text) and is decoded in the pipe, so no file is written in the guest.
 * Throws with OpenSSL's error output when it fails.
 */
export async function runOpenSslInspection(run: BackgroundCommand, command: string, bytes: Uint8Array): Promise<OpenSslResult> {
  const result = await run('/bin/sh', ['-c', `base64 -d | ${command}`], `${bytesToBase64(bytes)}\n`);
  if (result.exitCode !== 0) {
    throw new Error(result.stderr.trim() || `OpenSSL failed (exit code ${result.exitCode ?? 'unknown'}).`);
  }
  return { command, output: result.stdout.trimEnd() };
}
