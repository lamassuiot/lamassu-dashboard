import { useCallback, useState } from 'react';
import { decodeCertificatePem, type DecodedCertInfo } from '@/components/shared/DecodedCertificateSections';
import { useLatestRequest } from '@/hooks/useLatestRequest';
import { splitPemCertificates } from '@/lib/pem-bundle';

export interface DecodedCertificateEntry {
  pem: string;
  info: DecodedCertInfo;
}

/**
 * Decoded details of every certificate in the text last passed to `decode` (one or several PEMs),
 * in order. Decoding is async, so a result is applied only while its text is still the latest one.
 */
export function useDecodedCertificatePems() {
  const [entries, setEntries] = useState<DecodedCertificateEntry[]>([]);
  const startRequest = useLatestRequest();

  const decode = useCallback(async (text: string) => {
    const isLatest = startRequest();
    const pems = splitPemCertificates(text);
    const decoded = await Promise.all(pems.map(async pem => ({ pem, info: await decodeCertificatePem(pem) })));
    if (isLatest()) setEntries(decoded);
  }, [startRequest]);

  return [entries, decode] as const;
}
