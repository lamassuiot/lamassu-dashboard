import { describe, it, expect } from 'vitest';
import { decomposeTagByte, getHexTagColor, getTypeColor } from './asn1-colors';

describe('decomposeTagByte', () => {
  it('decomposes a constructed universal SEQUENCE tag', () => {
    expect(decomposeTagByte('30')).toMatchObject({
      binary: '00110000',
      class: 'Universal',
      constructed: true,
      tagNumber: 16,
    });
  });

  it('decomposes a context-specific tag', () => {
    expect(decomposeTagByte('A0')).toMatchObject({ class: 'Context', constructed: true, tagNumber: 0 });
  });
});

describe('colour helpers', () => {
  it('returns the neutral token when colours are disabled', () => {
    expect(getTypeColor('SEQUENCE', false)).toBe('text-foreground');
    expect(getHexTagColor('30', false)).toBe('text-foreground');
  });

  it('gives every enabled type colour a dark variant', () => {
    for (const type of ['SEQUENCE', 'INTEGER', 'OBJECT IDENTIFIER', 'UTF8String', 'UTCTime', 'NULL', '[0]']) {
      expect(getTypeColor(type, true)).toMatch(/dark:/);
    }
  });

  it('highlights known hex tags and leaves unknown bytes plain', () => {
    expect(getHexTagColor('30', true)).toMatch(/text-blue-600/);
    expect(getHexTagColor('ff', true)).toBe('');
  });
});
