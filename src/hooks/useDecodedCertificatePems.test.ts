import { describe, it, expect } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useDecodedCertificatePems } from './useDecodedCertificatePems'
import { OPENSSL_EC_CA_PEM, VALID_RSA_CERT_PEM } from '@/lib/test-utils/fixtures/certificates'

describe('useDecodedCertificatePems', () => {
  it('decodes every certificate of a bundle', async () => {
    const { result } = renderHook(() => useDecodedCertificatePems())

    await act(() => result.current[1](`${VALID_RSA_CERT_PEM}\n${OPENSSL_EC_CA_PEM}`))

    expect(result.current[0]).toHaveLength(2)
    expect(result.current[0].every(entry => !entry.info.error)).toBe(true)
  })

  it('reports input that is not a certificate as an error', async () => {
    const { result } = renderHook(() => useDecodedCertificatePems())

    await act(() => result.current[1]('hello'))

    expect(result.current[0]).toHaveLength(1)
    expect(result.current[0][0].info.error).toMatch(/^Failed to parse certificate/)
  })

  it('clears the entries for blank text', async () => {
    const { result } = renderHook(() => useDecodedCertificatePems())

    await act(() => result.current[1](VALID_RSA_CERT_PEM))
    await act(() => result.current[1](''))

    expect(result.current[0]).toEqual([])
  })
})
