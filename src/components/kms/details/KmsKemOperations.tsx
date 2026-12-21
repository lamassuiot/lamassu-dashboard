'use client';

import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { CodeSnippet } from '@/components/shared/CodeSnippet';
import { FormFieldError, FormValidationSummary } from '@/components/shared/FormValidationSummary';
import { SecretValue } from '@/components/shared/SecretValue';
import { decapsulateWithKmsKey, encapsulateWithKmsKey, type KmsKeyEncapsulation } from '@/lib/kms-data';
import { ciphertextToBase64, type CiphertextEncoding } from '@/lib/kem-ciphertext';
import { sileo } from '@/lib/toast';

interface KmsKemOperationsProps {
  keyId: string;
  hasPrivateKey: boolean;
}

export function KmsKemOperations({ keyId, hasPrivateKey }: Readonly<KmsKemOperationsProps>) {
  const [isEncapsulating, setIsEncapsulating] = useState(false);
  const [encapsulation, setEncapsulation] = useState<KmsKeyEncapsulation | null>(null);

  const [ciphertextInput, setCiphertextInput] = useState('');
  const [encoding, setEncoding] = useState<CiphertextEncoding>('BASE64');
  const [isDecapsulating, setIsDecapsulating] = useState(false);
  const [decapsulatedKey, setDecapsulatedKey] = useState('');

  const ciphertext = ciphertextToBase64(ciphertextInput, encoding);
  const ciphertextError = ciphertext.error;
  const decapsulateErrors = ciphertextError ? [ciphertextError] : [];

  const handleEncapsulate = async () => {
    setIsEncapsulating(true);
    setEncapsulation(null);
    try {
      setEncapsulation(await encapsulateWithKmsKey(keyId));
      sileo.success({ title: 'Encapsulation Success', description: 'A shared secret and its ciphertext were generated.' });
    } catch (error: any) {
      sileo.error({ title: 'Encapsulation Error', description: error.message });
    } finally {
      setIsEncapsulating(false);
    }
  };

  const handleDecapsulate = async () => {
    if (ciphertext.base64 === undefined) return;

    setIsDecapsulating(true);
    setDecapsulatedKey('');
    try {
      const result = await decapsulateWithKmsKey(keyId, ciphertext.base64);
      setDecapsulatedKey(result.shared_key);
      sileo.success({ title: 'Decapsulation Success', description: 'The shared secret was recovered.' });
    } catch (error: any) {
      sileo.error({ title: 'Decapsulation Error', description: error.message });
    } finally {
      setIsDecapsulating(false);
    }
  };

  return (
    <div>
      <div className="grid grid-cols-1 gap-6 py-6 first:pt-0 lg:grid-cols-3 lg:gap-10">
        <div>
          <p className="font-semibold">Encapsulate</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Generate a shared secret and the ciphertext that lets the private key holder recover it. Uses the public key only.
          </p>
        </div>
        <div className="space-y-4 lg:col-span-2">
          <Button onClick={handleEncapsulate} disabled={isEncapsulating}>
            {isEncapsulating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isEncapsulating ? 'Encapsulating…' : 'Encapsulate'}
          </Button>
          {encapsulation && (
            <div className="space-y-4">
              <CodeSnippet language="base64" title="Ciphertext" content={encapsulation.ciphertext} downloadFilename="ciphertext.b64" />
              <SecretValue label="Shared secret (Base64)" value={encapsulation.shared_key} />
            </div>
          )}
        </div>
      </div>

      <Separator />

      <div className="grid grid-cols-1 gap-6 py-6 lg:grid-cols-3 lg:gap-10">
        <div>
          <p className="font-semibold">Decapsulate</p>
          <p className="mt-1 text-sm text-muted-foreground">Recover the shared secret from a ciphertext using this key.</p>
        </div>
        <div className="space-y-4 lg:col-span-2">
          {hasPrivateKey ? (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_200px]">
                <div className="space-y-1.5">
                  <Label htmlFor="kemCiphertext">Ciphertext</Label>
                  <Textarea
                    id="kemCiphertext"
                    value={ciphertextInput}
                    onChange={(event) => setCiphertextInput(event.target.value)}
                    placeholder="Enter the ciphertext…"
                    rows={4}
                    className="font-mono"
                    disabled={isDecapsulating}
                    aria-invalid={!!ciphertextError}
                    aria-describedby={ciphertextError ? 'kem-ciphertext-error' : undefined}
                  />
                  {ciphertextError && <FormFieldError id="kem-ciphertext-error" title={ciphertextError} />}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="kemCiphertextEncoding">Encoding</Label>
                  <Select value={encoding} onValueChange={(value) => setEncoding(value as CiphertextEncoding)} disabled={isDecapsulating}>
                    <SelectTrigger id="kemCiphertextEncoding"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="BASE64">Base64</SelectItem>
                      <SelectItem value="HEX">Hexadecimal</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <FormValidationSummary errors={decapsulateErrors} />
              <Button onClick={handleDecapsulate} disabled={isDecapsulating || decapsulateErrors.length > 0}>
                {isDecapsulating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isDecapsulating ? 'Decapsulating…' : 'Decapsulate'}
              </Button>
              {decapsulatedKey && <SecretValue label="Shared secret (Base64)" value={decapsulatedKey} />}
            </>
          ) : (
            <Alert>
              <AlertDescription>Decapsulation needs the private key, which the KMS does not hold for this key.</AlertDescription>
            </Alert>
          )}
        </div>
      </div>
    </div>
  );
}
