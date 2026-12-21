
import type { CertificateData } from '@/types/certificate';
import { get_CA_API_BASE_URL, handleApiError } from './api-domains';
import { apiFetch } from './api-client';
import { parseCertificatePemDetails } from './ca-data';
import { base64ToPem } from '@/lib-crypto';
import { formatKmsKeyTypeDisplay, getAlgorithmFamily } from './pqc';


// API Response Structures for Issued Certificates
interface ApiKeyMetadata {
  type: string;
  bits?: number;
  curve_name?: string;
  strength?: string;
}

interface ApiDistinguishedName {
  common_name: string;
  organization?: string;
  organization_unit?: string;
  country?: string;
  state?: string;
  locality?: string;
}

interface ApiIssuerMetadata {
  serial_number: string;
  id: string; // Issuer CA's ID
  level: number;
}

export interface ApiIssuedCertificateItem {
  serial_number: string;
  subject_key_id: string;
  authority_key_id: string;
  metadata: Record<string, any>;
  status: string;
  certificate: string;
  key_metadata: ApiKeyMetadata;
  subject: ApiDistinguishedName;
  issuer: ApiDistinguishedName;
  valid_from: string;
  issuer_metadata: ApiIssuerMetadata;
  valid_to: string;
  revocation_timestamp?: string;
  revocation_reason?: string;
  type?: string;
  engine_id?: string;
  key_id?: string; // KMS key ID of the certificate's key, empty when the KMS does not hold it
  is_ca: boolean;
  has_private_key: boolean;
}

export interface ApiIssuedCertificateListResponse {
  next: string | null;
  list: ApiIssuedCertificateItem[];
}

async function transformApiIssuedCertificateToLocal(apiCert: ApiIssuedCertificateItem): Promise<CertificateData> {
  // `bits` doubles as a parameter-set ID for composite/SLH-DSA keys — never a
  // literal bit count — so it must go through formatKmsKeyTypeDisplay rather
  // than being appended as "(N bit)".
  let metadataAlgorithm: string;
  if (apiCert.key_metadata.bits) {
    metadataAlgorithm = formatKmsKeyTypeDisplay(apiCert.key_metadata.type, apiCert.key_metadata.bits);
  } else if (apiCert.key_metadata.curve_name) {
    metadataAlgorithm = `${apiCert.key_metadata.type} (${apiCert.key_metadata.curve_name})`;
  } else {
    metadataAlgorithm = apiCert.key_metadata.type;
  }

  const subjectDisplay = apiCert.subject.common_name || `SN:${apiCert.serial_number}`;
  const issuerDisplay = apiCert.issuer.common_name || `CA_ID:${apiCert.issuer_metadata.id}`;

  let pemData = '';
  if (typeof window !== 'undefined' && apiCert.certificate) {
    try {
      pemData = base64ToPem(apiCert.certificate);
    } catch (e) {
      console.error("Failed to decode base64 PEM data for SN:", apiCert.serial_number, e);
      pemData = "Error: Could not decode PEM data.";
    }
  }

  const subjectDNParts: string[] = [];
  if (apiCert.subject.common_name) subjectDNParts.push(`CN=${apiCert.subject.common_name}`);
  if (apiCert.subject.organization) subjectDNParts.push(`O=${apiCert.subject.organization}`);
  if (apiCert.subject.organization_unit) subjectDNParts.push(`OU=${apiCert.subject.organization_unit}`);
  if (apiCert.subject.locality) subjectDNParts.push(`L=${apiCert.subject.locality}`);
  if (apiCert.subject.state) subjectDNParts.push(`ST=${apiCert.subject.state}`);
  if (apiCert.subject.country) subjectDNParts.push(`C=${apiCert.subject.country}`);
  const fullSubject = subjectDNParts.join(', ');

  const issuerDNParts: string[] = [];
  if (apiCert.issuer.common_name) issuerDNParts.push(`CN=${apiCert.issuer.common_name}`);
  if (apiCert.issuer.organization) issuerDNParts.push(`O=${apiCert.issuer.organization}`);
  if (apiCert.issuer.organization_unit) issuerDNParts.push(`OU=${apiCert.issuer.organization_unit}`);
  const fullIssuer = issuerDNParts.join(', ');

  // Parse the PEM to extract additional details like OCSP URLs
  const parsedDetails = await parseCertificatePemDetails(pemData);

  // Prefer the algorithm derived from the certificate's actual public key OID:
  // `key_metadata.type` can report "0" (unknown) for composite and ML-KEM keys
  // due to a backend gap, while the OID parsed straight from the PEM is always
  // authoritative.
  const parsedAlgorithm = parsedDetails.publicKeyAlgorithm && parsedDetails.publicKeyAlgorithm !== 'N/A'
    ? parsedDetails.publicKeyAlgorithm
    : undefined;
  const metadataTypeUnknown = !apiCert.key_metadata.type || apiCert.key_metadata.type === '0';
  const publicKeyAlgorithm = metadataTypeUnknown && parsedAlgorithm ? parsedAlgorithm : metadataAlgorithm;
  const algorithmFamily = getAlgorithmFamily(parsedAlgorithm ?? publicKeyAlgorithm);

  return {
    id: apiCert.serial_number,
    fileName: `${subjectDisplay.replace(/[^a-z0-9]/gi, '_').toLowerCase() || 'certificate'}.pem`,
    subject: fullSubject || subjectDisplay,
    issuer: fullIssuer || issuerDisplay,
    serialNumber: apiCert.serial_number,
    validFrom: apiCert.valid_from,
    validTo: apiCert.valid_to,
    pemData: pemData,
    apiStatus: apiCert.status,
    revocationReason: apiCert.revocation_reason,
    revocationTimestamp: apiCert.revocation_timestamp,
    hasPrivateKey: apiCert.has_private_key,
    publicKeyAlgorithm,
    algorithmFamily,
    fingerprintSha256: parsedDetails.fingerprintSha256,
    issuerCaId: apiCert.issuer_metadata.id,
    rawApiData: apiCert,
    // Populate fields from parsed details
    sans: parsedDetails.sans,
    signatureAlgorithm: parsedDetails.signatureAlgorithm,
    ocspUrls: parsedDetails.ocspUrls,
    crlDistributionPoints: parsedDetails.crlDistributionPoints,
    caIssuersUrls: parsedDetails.caIssuersUrls,
    keyUsage: parsedDetails.keyUsage,
    extendedKeyUsage: parsedDetails.extendedKeyUsage,
    relatedCertificate: parsedDetails.relatedCertificate,
  };
}

/**
 * Returns null if the certificate does not exist (404). Any other failure throws.
 */
export async function fetchIssuedCertificate(serialNumber: string): Promise<CertificateData | null> {
  const apiSerial = serialNumber.replace(/:/g, '');
  const response = await apiFetch(`${get_CA_API_BASE_URL()}/certificates/${encodeURIComponent(apiSerial)}`);

  if (response.status === 404) {
    return null;
  }

  const apiCert = await handleApiError<ApiIssuedCertificateItem>(response, 'Failed to fetch certificate');
  return transformApiIssuedCertificateToLocal(apiCert!);
}

interface FetchIssuedCertificatesParams {
  apiQueryString?: string;
  forCaId?: string;
}

export async function fetchIssuedCertificates(
  params: FetchIssuedCertificatesParams
): Promise<{ certificates: CertificateData[]; nextToken: string | null }> {
  const { apiQueryString, forCaId } = params;

  const baseUrl = forCaId
    ? `${get_CA_API_BASE_URL()}/cas/${forCaId}/certificates`
    : `${get_CA_API_BASE_URL()}/certificates`;

  const finalQueryString = apiQueryString || 'sort_by=valid_from&sort_mode=desc&page_size=10';

  const response = await apiFetch(`${baseUrl}?${finalQueryString}`);
  const apiResponse = await handleApiError<ApiIssuedCertificateListResponse>(response, 'Failed to fetch issued certificates');

  if (!apiResponse?.list) {
    console.warn("API response for issued certificates is missing 'list' property:", apiResponse);
    return { certificates: [], nextToken: null };
  }

  const certificates = await Promise.all(
    apiResponse.list.map(transformApiIssuedCertificateToLocal)
  );
  return { certificates, nextToken: apiResponse.next };
}

// Helper to find a certificate by serial number from a list
export function findCertificateBySerialNumber(serialNumber: string, certificates: CertificateData[]): CertificateData | null {
  return certificates.find(cert => cert.serialNumber === serialNumber) || null;
}

// Shared function to update certificate status (revoke or re-activate)
interface UpdateStatusParams {
  serialNumber: string;
  status: 'ACTIVE' | 'REVOKED';
  reason?: string;
}

export async function updateCertificateStatus({
  serialNumber,
  status,
  reason,
}: UpdateStatusParams): Promise<void> {
  const body: { status: 'ACTIVE' | 'REVOKED', revocation_reason?: string } = { status };
  if (status === 'REVOKED' && reason) {
    body.revocation_reason = reason;
  }

  const apiFormattedSerialNumber = serialNumber.replace(/:/g, '');
  const response = await apiFetch(`${get_CA_API_BASE_URL()}/certificates/${encodeURIComponent(apiFormattedSerialNumber)}/status`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  await handleApiError(response, `Failed to ${status === 'REVOKED' ? 'revoke' : 're-activate'} certificate`);
}

export interface PatchOperation {
  op: "add" | "remove" | "replace";
  path: string;
  value?: any;
}

export async function updateCertificateMetadata(serialNumber: string, patchOperations: PatchOperation[]): Promise<void> {
  const apiFormattedSerialNumber = serialNumber.replace(/:/g, '');
  const response = await apiFetch(`${get_CA_API_BASE_URL()}/certificates/${encodeURIComponent(apiFormattedSerialNumber)}/metadata`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ patches: patchOperations }),
  });
  await handleApiError(response, 'Failed to update certificate metadata');
}


// Import Certificate Types
export interface ImportCertificateBody {
  metadata: Record<string, any>;
  certificate: string; // Base64 encoded certificate
}

export async function importCertificate(payload: ImportCertificateBody): Promise<void> {
  const response = await apiFetch(`${get_CA_API_BASE_URL()}/certificates/import`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await handleApiError(response, 'Failed to import certificate');
}

export async function deleteCertificate(serialNumber: string): Promise<void> {
    const apiFormattedSerialNumber = serialNumber.replace(/:/g, '');
    const response = await apiFetch(`${get_CA_API_BASE_URL()}/certificates/${encodeURIComponent(apiFormattedSerialNumber)}`, {
        method: 'DELETE',
    });
    await handleApiError(response, 'Failed to delete certificate');
}
