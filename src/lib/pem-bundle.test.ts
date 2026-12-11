import { describe, it, expect } from 'vitest'
import { splitPemCertificates } from './pem-bundle'
import { VALID_RSA_CERT_PEM } from '@/lib/test-utils/fixtures/certificates'

const blockOf = (body: string) => `-----BEGIN CERTIFICATE-----\n${body}\n-----END CERTIFICATE-----`

describe('splitPemCertificates', () => {
  it('returns nothing for blank text', () => {
    expect(splitPemCertificates('')).toEqual([])
    expect(splitPemCertificates('  \n ')).toEqual([])
  })

  it('returns a single certificate as one entry', () => {
    expect(splitPemCertificates(VALID_RSA_CERT_PEM)).toEqual([VALID_RSA_CERT_PEM.trim()])
  })

  it('splits a bundle and ignores text between the blocks', () => {
    const text = `# first\n${blockOf('AAAA')}\n\nnotes\n${blockOf('BBBB')}\n`
    expect(splitPemCertificates(text)).toEqual([blockOf('AAAA'), blockOf('BBBB')])
  })

  it('drops repeated certificates', () => {
    expect(splitPemCertificates(`${blockOf('AAAA')}\n${blockOf('AAAA')}`)).toEqual([blockOf('AAAA')])
  })

  it('keeps text without a certificate block so it can be reported as invalid', () => {
    expect(splitPemCertificates(' hello ')).toEqual(['hello'])
  })
})
