import { describe, expect, it } from 'vitest';

import { ciphertextToBase64 } from './kem-ciphertext';

describe('ciphertextToBase64', () => {
  it('passes valid base64 through without whitespace', () => {
    expect(ciphertextToBase64('Y3Rl\nc3Q=', 'BASE64')).toEqual({ base64: 'Y3Rlc3Q=' });
  });

  it('converts hex to base64, ignoring separators and a 0x prefix', () => {
    expect(ciphertextToBase64('0x63:74', 'HEX')).toEqual({ base64: 'Y3Q=' });
    expect(ciphertextToBase64('63 74', 'HEX')).toEqual({ base64: 'Y3Q=' });
  });

  it('rejects empty, malformed base64 and malformed hex input', () => {
    expect(ciphertextToBase64('  ', 'BASE64').error).toMatch(/required/);
    expect(ciphertextToBase64('not base64!', 'BASE64').error).toMatch(/Base64/);
    expect(ciphertextToBase64('Y3Q', 'BASE64').error).toMatch(/Base64/);
    expect(ciphertextToBase64('xyz', 'HEX').error).toMatch(/hexadecimal/);
    expect(ciphertextToBase64('abc', 'HEX').error).toMatch(/hexadecimal/);
  });
});
