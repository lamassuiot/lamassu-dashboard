
import { formatCertificateUsageLabel } from '@/lib/utils';
import { extendedKeyUsageOptions, keyUsageOptions } from '@/lib/certificate-usage-options';

// --- Key Specs ---
export const KEY_TYPE_OPTIONS = [
  { value: 'RSA', label: 'RSA' },
  { value: 'ECDSA', label: 'ECDSA' },
  { value: 'Ed25519', label: 'Ed25519' },
];

export const KEY_TYPE_OPTIONS_POST_QUANTUM = [
  ...KEY_TYPE_OPTIONS,
  { value: 'ML-DSA', label: 'ML-DSA (Post-Quantum)' },
  { value: 'SLH-DSA', label: 'SLH-DSA (Post-Quantum)' },
  { value: 'Composite-ML-DSA', label: 'Composite ML-DSA (Post-Quantum Hybrid)' },
];

export const RSA_KEY_SIZE_OPTIONS = [
  { value: '2048', label: '2048 bit' },
  { value: '3072', label: '3072 bit' },
  { value: '4096', label: '4096 bit' },
];

export const ECDSA_CURVE_OPTIONS = [
  { value: 'P-224', label: 'P-224 (NIST P-224, secp224r1)' },
  { value: 'P-256', label: 'P-256 (NIST P-256, secp256r1)' },
  { value: 'P-384', label: 'P-384 (NIST P-384, secp384r1)' },
  { value: 'P-521', label: 'P-521 (NIST P-521, secp521r1)' },
];

export const MLDSA_SECURITY_LEVEL_OPTIONS = [
  { value: 'ML-DSA-44', label: 'ML-DSA-44' },
  { value: 'ML-DSA-65', label: 'ML-DSA-65' },
  { value: 'ML-DSA-87', label: 'ML-DSA-87' },
];

export const MLKEM_PARAMETER_SET_OPTIONS = [
  { value: '768', label: 'ML-KEM-768' },
  { value: '1024', label: 'ML-KEM-1024' },
];

/**
 * SLH-DSA (FIPS 205) parameter set metadata.
 * Keys are the numeric IDs (1–12) returned by the KMS API as the key size.
 *
 * Ordered to match the circl `slhdsa.ID` enum used by the KMS engine
 * (SHA2/SHAKE alternate per security level, not grouped) — verified against
 * a real backend-issued certificate whose reported size (4) and embedded
 * public-key OID (arc 27, shake-128f) are only consistent with this
 * interleaved ordering. See lib-crypto/cert-parser.test.ts.
 */
export const SLHDSA_PARAM_SET_INFO: Record<string, { name: string; hash: string; security: string; speed: string }> = {
  '1':  { name: 'SHA2_128s',  hash: 'SHA-2',  security: '128-bit', speed: 'small sig' },
  '2':  { name: 'SHAKE_128s', hash: 'SHAKE',  security: '128-bit', speed: 'small sig' },
  '3':  { name: 'SHA2_128f',  hash: 'SHA-2',  security: '128-bit', speed: 'fast sig'  },
  '4':  { name: 'SHAKE_128f', hash: 'SHAKE',  security: '128-bit', speed: 'fast sig'  },
  '5':  { name: 'SHA2_192s',  hash: 'SHA-2',  security: '192-bit', speed: 'small sig' },
  '6':  { name: 'SHAKE_192s', hash: 'SHAKE',  security: '192-bit', speed: 'small sig' },
  '7':  { name: 'SHA2_192f',  hash: 'SHA-2',  security: '192-bit', speed: 'fast sig'  },
  '8':  { name: 'SHAKE_192f', hash: 'SHAKE',  security: '192-bit', speed: 'fast sig'  },
  '9':  { name: 'SHA2_256s',  hash: 'SHA-2',  security: '256-bit', speed: 'small sig' },
  '10': { name: 'SHAKE_256s', hash: 'SHAKE',  security: '256-bit', speed: 'small sig' },
  '11': { name: 'SHA2_256f',  hash: 'SHA-2',  security: '256-bit', speed: 'fast sig'  },
  '12': { name: 'SHAKE_256f', hash: 'SHAKE',  security: '256-bit', speed: 'fast sig'  },
};

export const SLHDSA_PARAM_SET_OPTIONS = Object.entries(SLHDSA_PARAM_SET_INFO).map(([id, info]) => ({
  value: id,
  label: `${id} - ${info.name} (${info.hash}, ${info.security}, ${info.speed})`,
}));

/**
 * Human-readable display name for composite (ML-DSA + traditional) key/algorithm
 * types. Kept as a single constant so every UI surface (key type dropdowns,
 * key detail badges, signature algorithm labels) renders the same wording.
 */
export const COMPOSITE_MLDSA_RSA_DISPLAY_NAME = 'Composite-Signature';

/**
 * Composite-ML-DSA-RSA (IETF composite-sigs draft) parameter set metadata.
 * Keys are the numeric IDs (1–8) returned by the KMS API as the key size.
 */
export const COMPOSITE_MLDSA_RSA_PARAM_SET_INFO: Record<string, { name: string }> = {
  '1': { name: 'MLDSA44-RSA2048-PSS-SHA256'   },
  '2': { name: 'MLDSA44-RSA2048-PKCS15-SHA256' },
  '3': { name: 'MLDSA65-RSA3072-PSS-SHA512'   },
  '4': { name: 'MLDSA65-RSA3072-PKCS15-SHA512' },
  '5': { name: 'MLDSA65-RSA4096-PSS-SHA512'   },
  '6': { name: 'MLDSA65-RSA4096-PKCS15-SHA512' },
  '7': { name: 'MLDSA87-RSA3072-PSS-SHA512'   },
  '8': { name: 'MLDSA87-RSA4096-PSS-SHA512'   },
};

export const COMPOSITE_MLDSA_RSA_PARAM_SET_OPTIONS = Object.entries(COMPOSITE_MLDSA_RSA_PARAM_SET_INFO).map(([id, info]) => ({
  value: id,
  label: `${id} - ${info.name}`,
}));

/**
 * Full composite ML-DSA parameter set metadata across all three families
 * (RSA, ECDSA, Ed25519) reported by the KMS API. Superset of
 * `COMPOSITE_MLDSA_RSA_PARAM_SET_INFO` — use this one for anything that needs
 * to resolve a parameter-set ID regardless of family.
 */
export const COMPOSITE_MLDSA_PARAM_SET_INFO: Record<string, { name: string }> = {
  ...COMPOSITE_MLDSA_RSA_PARAM_SET_INFO,
  '9': { name: 'MLDSA44-ECDSA-P256-SHA256' },
  '10': { name: 'MLDSA65-ECDSA-P256-SHA512' },
  '11': { name: 'MLDSA65-ECDSA-P384-SHA512' },
  '12': { name: 'MLDSA87-ECDSA-P384-SHA512' },
  '13': { name: 'MLDSA87-ECDSA-P521-SHA512' },
  '14': { name: 'MLDSA44-Ed25519-SHA512' },
  '15': { name: 'MLDSA65-Ed25519-SHA512' },
};

/** All 15 composite parameter sets, spanning the RSA, ECDSA, and Ed25519 families. */
export const COMPOSITE_MLDSA_PARAM_SET_OPTIONS = Object.entries(COMPOSITE_MLDSA_PARAM_SET_INFO).map(([id, info]) => ({
  value: id,
  label: `${id} - ${info.name}`,
}));

// --- Key Specs ---
// Created for easy of reuse and convenience
export const KEY_SPEC_OPTIONS: Record<string, { value: string, label: string }[]> = {
    'RSA': RSA_KEY_SIZE_OPTIONS,
    'ECDSA': ECDSA_CURVE_OPTIONS,
    'Ed25519': [],
    'ML-DSA': MLDSA_SECURITY_LEVEL_OPTIONS,
    'ML-KEM': MLKEM_PARAMETER_SET_OPTIONS,
    'SLH-DSA': SLHDSA_PARAM_SET_OPTIONS,
    'Composite-ML-DSA': COMPOSITE_MLDSA_PARAM_SET_OPTIONS,
};

/** Algorithm families supported by KMS crypto engines, grouped for display. */
const ALGORITHM_TYPE_GROUPS: { label: string; types: string[] }[] = [
  { label: 'T (Traditional)', types: ['RSA', 'ECDSA', 'ED25519'] },
  { label: 'PQ (Pure PQC)', types: ['ML-DSA', 'SLH-DSA'] },
  { label: 'KEM (Key Encapsulation)', types: ['ML-KEM'] },
  { label: 'PQ/T (Hybrid)', types: ['COMPOSITE-SIGNATURE', 'COMPOSITE-ML-DSA-RSA', 'COMPOSITE-ML-DSA-ECDSA', 'COMPOSITE-ML-DSA-ED25519'] },
];

/**
 * Groups a crypto engine's supported key types into the standard
 * Traditional / Pure PQC / Hybrid families, keeping only the types that are
 * actually supported and preserving the engine's reported casing.
 */
export function groupSupportedAlgorithms<T extends { type: string }>(
  supportedKeyTypes: T[]
): { label: string; options: T[] }[] {
  return ALGORITHM_TYPE_GROUPS
    .map((group) => ({
      label: group.label,
      options: group.types.flatMap((type) => {
        const keyType = supportedKeyTypes.find(({ type: supportedType }) => supportedType.toUpperCase() === type);
        return keyType ? [keyType] : [];
      }),
    }))
    .filter((group) => group.options.length > 0);
}

// --- Key Usages ---
export const KEY_USAGE_OPTIONS = keyUsageOptions.map((id) => ({
  id,
  label: formatCertificateUsageLabel(id),
})) as readonly { id: typeof keyUsageOptions[number]; label: string }[];

export const EKU_OPTIONS = extendedKeyUsageOptions.map((id) => ({
  id,
  label: formatCertificateUsageLabel(id),
})) as readonly { id: typeof extendedKeyUsageOptions[number]; label: string }[];
