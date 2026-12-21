import { describe, expect, it } from 'vitest'

import { isMlKemPrivateKeyPem, pkcs8AlgorithmOid } from '@/lib-crypto'

// RFC 9935 Appendix C.1 seed-only private keys.
const ML_KEM_768_SEED = `-----BEGIN PRIVATE KEY-----
MFQCAQAwCwYJYIZIAWUDBAQCBEKAQAABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZ
GhscHR4fICEiIyQlJicoKSorLC0uLzAxMjM0NTY3ODk6Ozw9Pj8=
-----END PRIVATE KEY-----`

const ML_KEM_1024_SEED = `-----BEGIN PRIVATE KEY-----
MFQCAQAwCwYJYIZIAWUDBAQDBEKAQAABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZ
GhscHR4fICEiIyQlJicoKSorLC0uLzAxMjM0NTY3ODk6Ozw9Pj8=
-----END PRIVATE KEY-----`

// PKCS#8 Ed25519 key (RFC 8410 section 10.3).
const ED25519 = `-----BEGIN PRIVATE KEY-----
MC4CAQAwBQYDK2VwBCIEINTuctv5E1hK1bbY8fdp+K06/nwoy/HU++CXqI9EdVhC
-----END PRIVATE KEY-----`

describe('pkcs8', () => {
  it('reads the algorithm OID of a PKCS#8 key', () => {
    expect(pkcs8AlgorithmOid(ML_KEM_768_SEED)).toBe('2.16.840.1.101.3.4.4.2')
    expect(pkcs8AlgorithmOid(ML_KEM_1024_SEED)).toBe('2.16.840.1.101.3.4.4.3')
    expect(pkcs8AlgorithmOid(ED25519)).toBe('1.3.101.112')
  })

  it('detects ML-KEM private keys', () => {
    expect(isMlKemPrivateKeyPem(ML_KEM_768_SEED)).toBe(true)
    expect(isMlKemPrivateKeyPem(ML_KEM_1024_SEED)).toBe(true)
    expect(isMlKemPrivateKeyPem(ED25519)).toBe(false)
  })

  it('does not throw on input that is not a PKCS#8 key', () => {
    expect(isMlKemPrivateKeyPem('')).toBe(false)
    expect(isMlKemPrivateKeyPem('not a pem')).toBe(false)
    expect(isMlKemPrivateKeyPem('-----BEGIN PRIVATE KEY-----\n!!!\n-----END PRIVATE KEY-----')).toBe(false)
    expect(pkcs8AlgorithmOid('-----BEGIN PRIVATE KEY-----\nAAAA\n-----END PRIVATE KEY-----')).toBeUndefined()
  })
})
