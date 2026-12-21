import { describe, expect, it } from 'vitest';

import { resolveKeyTab } from './kms-key-tabs';

describe('resolveKeyTab', () => {
  it('sends KEM keys away from signing tabs', () => {
    expect(resolveKeyTab('sign-verify', true)).toBe('information');
    expect(resolveKeyTab('generate-csr', true)).toBe('information');
    expect(resolveKeyTab('encapsulate-decapsulate', true)).toBe('encapsulate-decapsulate');
  });

  it('sends signing keys away from the KEM tab', () => {
    expect(resolveKeyTab('encapsulate-decapsulate', false)).toBe('information');
    expect(resolveKeyTab('sign-verify', false)).toBe('sign-verify');
  });

  it('keeps shared tabs', () => {
    expect(resolveKeyTab('metadata', true)).toBe('metadata');
    expect(resolveKeyTab('public-key', false)).toBe('public-key');
  });
});
