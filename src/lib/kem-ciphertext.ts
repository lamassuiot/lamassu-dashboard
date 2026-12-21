import { arrayBufferToBase64, hexToBytes } from '@/lib-crypto';

export type CiphertextEncoding = 'BASE64' | 'HEX';

export type CiphertextResult = { base64: string; error?: undefined } | { base64?: undefined; error: string };

/** Normalises a user-entered ciphertext to the base64 the KMS decapsulate endpoint expects. */
export function ciphertextToBase64(input: string, encoding: CiphertextEncoding): CiphertextResult {
  if (!input.trim()) {
    return { error: 'Ciphertext required. Enter the ciphertext to decapsulate.' };
  }

  if (encoding === 'HEX') {
    try {
      const bytes = hexToBytes(input);
      return { base64: arrayBufferToBase64(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer) };
    } catch {
      return { error: 'Ciphertext is not valid hexadecimal.' };
    }
  }

  const stripped = input.replaceAll(/\s+/g, '');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(stripped) || stripped.length % 4 !== 0) {
    return { error: 'Ciphertext is not valid Base64.' };
  }
  return { base64: stripped };
}
