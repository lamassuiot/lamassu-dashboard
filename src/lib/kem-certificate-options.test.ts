import { describe, expect, it } from 'vitest';

import { certificateOptionsFor } from './kem-certificate-options';

describe('certificateOptionsFor', () => {
  it('limits KEM keys to key encipherment and never marks them as CA', () => {
    expect(certificateOptionsFor(true, ['DigitalSignature', 'KeyEncipherment'], true)).toEqual({
      keyUsages: ['KeyEncipherment'],
      isCA: false,
    });
  });

  it('leaves other keys as chosen', () => {
    expect(certificateOptionsFor(false, ['DigitalSignature'], true)).toEqual({
      keyUsages: ['DigitalSignature'],
      isCA: true,
    });
  });
});
