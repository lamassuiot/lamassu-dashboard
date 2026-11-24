import { describe, it, expect } from 'vitest'
import * as asn1js from 'asn1js'
import { AttributeTypeAndValue, RelativeDistinguishedNames } from 'pkijs'
import { parseCertificatePem, parseCertificatePemDetails, abToHex, parseDistinguishedName, parseCertificateSubjectRdns, distinguishedNameFields } from '@/lib-crypto'
import { OPENSSL_COMMA_SUBJECT_PEM, OPENSSL_EC_CA_PEM, VALID_RSA_CERT_PEM, VALID_SLHDSA_CERT_PEM } from '@/lib/test-utils/fixtures/certificates'

describe('cert-parser', () => {
  it('should parse a valid certificate and populate fields', async () => {
    const parsed = await parseCertificatePemDetails(VALID_RSA_CERT_PEM)

    expect(parsed.subject).toContain('O=Internet Widgits Pty Ltd')
    expect(parsed.issuer).toContain('O=Internet Widgits Pty Ltd')
    expect(parsed.publicKeyAlgorithm).toContain('RSA')
    expect(parsed.publicKeySpec).toEqual({ algorithm: 'RSA', size: '2048' })
    expect(parsed.signatureAlgorithm.toLowerCase()).toContain('sha')
    expect(parsed.fingerprintSha256).toBeDefined()
  })

  it('reads the EC curve into the algorithm label and the public key spec', async () => {
    const parsed = await parseCertificatePemDetails(OPENSSL_EC_CA_PEM)

    expect(parsed.publicKeyAlgorithm).toBe('EC (Curve: P-256)')
    expect(parsed.publicKeySpec).toEqual({ algorithm: 'ECDSA', size: 'P-256' })
  })

  it('should resolve a post-quantum public key/signature OID to a readable name instead of the raw OID', async () => {
    const parsed = await parseCertificatePemDetails(VALID_SLHDSA_CERT_PEM)

    expect(parsed.publicKeyAlgorithm).toBe('SLH-DSA-SHAKE-128f')
    expect(parsed.publicKeySpec).toEqual({ algorithm: 'SLH-DSA', size: '4' })
    expect(parsed.signatureAlgorithm).toBe('SLH-DSA-SHAKE-128f')
  })

  it('should return sane defaults for empty or invalid PEM', async () => {
    const parsed = await parseCertificatePemDetails('')
    expect(parsed.subject).toBe('N/A')
    expect(parsed.issuer).toBe('N/A')
    expect(parsed.publicKeyAlgorithm).toBe('N/A')
    expect(parsed.publicKeySpec).toBeUndefined()
    expect(parsed.fingerprintSha256).toBeUndefined()
  })

  it('parseCertificatePem throws for input that is not a PEM certificate', async () => {
    await expect(parseCertificatePem('')).rejects.toThrow()
    await expect(parseCertificatePem('hello')).rejects.toThrow()
    await expect(parseCertificatePem(VALID_RSA_CERT_PEM.slice(0, 200))).rejects.toThrow()
  })

  it('parseCertificatePem parses a valid certificate', async () => {
    const parsed = await parseCertificatePem(VALID_RSA_CERT_PEM)
    expect(parsed.issuer).toContain('O=Internet Widgits Pty Ltd')
  })

  it('should correctly convert bytes to hex with abToHex', () => {
    const buf = new Uint8Array([0x00, 0x0a, 0xff]).buffer
    expect(abToHex(buf)).toBe('000aff')
    expect(abToHex(buf, ':', false)).toBe('00:0a:ff')
  })

  it('should split a DN into ordered parts and unescape commas with parseDistinguishedName', () => {
    expect(parseDistinguishedName(String.raw`C=ES, O=Acme\, Inc., CN=Root CA`)).toEqual([
      { label: 'C', value: 'ES' },
      { label: 'O', value: 'Acme, Inc.' },
      { label: 'CN', value: 'Root CA' },
    ])
    expect(parseDistinguishedName('')).toEqual([])
  })

  it('should read subject RDNs in encoded order with their string types', () => {
    expect(parseCertificateSubjectRdns(OPENSSL_EC_CA_PEM)).toEqual([
      [{ type: '2.5.4.3', value: 'External Root CA', tag: 12 }],
      [{ type: '2.5.4.10', value: 'Acme', tag: 12 }],
    ])
    expect(parseCertificateSubjectRdns('not a certificate')).toBeNull()
  })

  it('should keep commas inside attribute values in the parsed DN fields', async () => {
    const parsed = await parseCertificatePemDetails(OPENSSL_COMMA_SUBJECT_PEM)
    const expected = { cn: 'Comma Root', c: 'ES', st: undefined, l: undefined, o: 'Acme, Inc.', ou: 'PKI, Ops' }
    expect(parsed.subjectFields).toStrictEqual(expected)
    expect(parsed.issuerFields).toStrictEqual(expected)
  })

  it('should tell an attribute encoded with an empty value apart from a missing one', () => {
    const attribute = (type: string, value: string) =>
      new AttributeTypeAndValue({ type, value: new asn1js.Utf8String({ value }) })
    const name = new RelativeDistinguishedNames({
      typesAndValues: [attribute('2.5.4.3', 'device-01'), attribute('2.5.4.7', '')],
    })

    const fields = distinguishedNameFields(name)

    expect(fields.cn).toBe('device-01')
    expect(fields.l).toBe('')
    expect(fields.st).toBeUndefined()
  })
})
