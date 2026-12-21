import { describe, expect, it } from 'vitest'

import { parseCertificatePemDetails } from '@/lib-crypto'
import {
  RFC9935_MLKEM1024_CERT_PEM,
  RFC9935_MLKEM512_CERT_PEM,
  RFC9935_MLKEM768_CERT_PEM,
} from '@/lib/test-utils/fixtures/mlkem-certificates'

describe('cert-parser ML-KEM certificates (RFC 9935 C.3)', () => {
  it.each([
    ['512', RFC9935_MLKEM512_CERT_PEM, 'ML-DSA-44'],
    ['768', RFC9935_MLKEM768_CERT_PEM, 'ML-DSA-65'],
    ['1024', RFC9935_MLKEM1024_CERT_PEM, 'ML-DSA-87'],
  ])('labels an ML-KEM-%s public key and its ML-DSA signature', async (size, pem, signature) => {
    const parsed = await parseCertificatePemDetails(pem)

    expect(parsed.publicKeyAlgorithm).toBe(`ML-KEM-${size}`)
    expect(parsed.publicKeySpec).toEqual({ algorithm: 'ML-KEM', size })
    expect(parsed.signatureAlgorithm).toBe(signature)
  })

  it('reads the key usage and CA flag of an ML-KEM certificate', async () => {
    const parsed = await parseCertificatePemDetails(RFC9935_MLKEM768_CERT_PEM)

    expect(parsed.isCa).toBeFalsy()
    expect((parsed.keyUsage ?? []).map((usage) => usage.toLowerCase())).toContain('keyencipherment')
  })
})
