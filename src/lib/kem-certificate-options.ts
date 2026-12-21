export const KEM_CERTIFICATE_KEY_USAGES = ['KeyEncipherment'];

export const KEM_KEY_USAGE_NOTE = 'ML-KEM certificates always carry key encipherment only (RFC 9935).';
export const KEM_CA_NOTE = 'ML-KEM keys cannot sign, so their certificates are never CA certificates.';

/** Key usages and CA flag a certificate request may use: KEM keys are limited to key encipherment and never CA. */
export function certificateOptionsFor(
  isKemKey: boolean,
  keyUsages: string[],
  isCA: boolean,
): { keyUsages: string[]; isCA: boolean } {
  return isKemKey ? { keyUsages: KEM_CERTIFICATE_KEY_USAGES, isCA: false } : { keyUsages, isCA };
}
