import { describe, expect, it } from 'vitest';

import { groupSupportedAlgorithms } from './form-options';

describe('groupSupportedAlgorithms', () => {
  it('groups supported key types by family, including key encapsulation', () => {
    const groups = groupSupportedAlgorithms([
      { type: 'ML-KEM' },
      { type: 'RSA' },
      { type: 'ML-DSA' },
      { type: 'Composite-ML-DSA-RSA' },
    ]);

    expect(groups.map((group) => [group.label, group.options.map(({ type }) => type)])).toEqual([
      ['T (Traditional)', ['RSA']],
      ['PQ (Pure PQC)', ['ML-DSA']],
      ['KEM (Key Encapsulation)', ['ML-KEM']],
      ['PQ/T (Hybrid)', ['Composite-ML-DSA-RSA']],
    ]);
  });

  it('omits the key encapsulation group when no engine supports it', () => {
    const groups = groupSupportedAlgorithms([{ type: 'RSA' }]);

    expect(groups.map((group) => group.label)).toEqual(['T (Traditional)']);
  });
});
