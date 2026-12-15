/**
 * ASN.1 fixtures for the decoder tests, generated with OpenSSL 4.1.
 * The CMP message is the ir (initialization request) `openssl cmp -cmd ir -reqout` writes before contacting the
 * server: PBM-protected with the test secret "test", for a throwaway P-256 key and subject CN=device-1.
 */

/** CMP PKIMessage (RFC 4210) carrying an ir, DER as Base64. */
export const CMP_IR_B64 = 'MIIBpTCBrgIBAqQVMBMxETAPBgNVBAMMCGRldmljZS0xpA8wDTELMAkGA1UEAwwCY2GgERgPMjAyNjEyMTUxMDQ1MDVaoT4wPAYJKoZIhvZ9B0INMC8EEJMlr/bzjvLUhbMmV8ysd94wCwYJYIZIAWUDBAIBAgIEADAKBggrBgEFBQgBAqIGBAQxMjM0pBIEEOO7tOGLixjPUvjLUDK+zHilEgQQWCLU3n7fI8OtcrRfb9N9U6CB2DCB1TCB0jB3AgEAMHKlFTATMREwDwYDVQQDDAhkZXZpY2UtMaZZMBMGByqGSM49AgEGCCqGSM49AwEHA0IABJOAFar8BWsYoM9qJTvOjiAmuSp7QXOZsSuOF+JbCueNJiGZiT3dIuIlBuV7sAKXTye53o5+hDAFkhHVQPyq7tmhVzAKBggqhkjOPQQDAgNJADBGAiEAl2KFmbSoLhSpN1wicLpnlEUbm61GFf4Zpj5qNan6NEMCIQDRWoUXua52DLeHU8Zj07C/5MBnfbl3iKqQA/FDT5da5KAXAxUAEcC1en95OpjJWzPGY5ySV1kd5sc=';

/** PKCS#10 certification request for CN=dev (P-256), DER as Base64. */
export const CSR_B64 = 'MIHHMHACAQAwDjEMMAoGA1UEAwwDZGV2MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEk4AVqvwFaxigz2olO86OICa5KntBc5mxK44X4lsK540mIZmJPd0i4iUG5XuwApdPJ7nejn6EMAWSEdVA/Kru2aAAMAoGCCqGSM49BAMCA0cAMEQCICMC78hc3T+0/ADFjfFu61w5XKhxAe7mSlYp4UZd88PHAiBCZN4xQjFSdeAmZ1/RFAHCySeE5JaDd7qyBC0FPRHMVg==';

/** Empty X.509 CRL issued by CN=test, DER as Base64. */
export const CRL_B64 = 'MIGlME4CAQEwCgYIKoZIzj0EAwIwDzENMAsGA1UEAwwEdGVzdBcNMjYxMjE1MTA0NjUwWhcNMjYxMjE2MTA0NjUwWqAOMAwwCgYDVR0UBAMCAQEwCgYIKoZIzj0EAwIDRwAwRAIgaCNvkZFDDbvB3WVaVaSaIDC8e1Lw8tOMlUgY/txY2wcCIFxf6YDc5rzHQdm/VlLZBLcstuHO5FUI0m6TO2siNTfk';
