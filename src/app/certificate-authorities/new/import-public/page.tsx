'use client';

import React, { useState } from 'react';
import { useRouter } from '@/lib/router';
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ArrowLeft, PlusCircle, Loader2 } from "lucide-react";
import { Separator } from '@/components/ui/separator';
import { sileo } from '@/lib/toast';
import { Alert } from '@/components/ui/alert';
import { DecodedCertificateSections } from '@/components/shared/DecodedCertificateSections';
import { useDecodedCertificatePems, type DecodedCertificateEntry } from '@/hooks/useDecodedCertificatePems';
import { importCa, type ImportCaPayload } from '@/lib/ca-data';
import { BreadcrumbPage } from '@/components/shared/BreadcrumbPage';
import { CertificatePemTextarea } from '@/components/shared/CertificatePemTextarea';
import { FormFieldError, FormValidationSummary } from '@/components/shared/FormValidationSummary';
import { pemToBase64 } from '@/lib-crypto';
import { ImportBatchList, type ImportBatchStatus } from '@/components/ca/ImportBatchList';

const caLabel = ({ info }: DecodedCertificateEntry) =>
  info.subjectFields?.cn || info.issuer || 'imported certificate';

export default function CreateCaImportPublicPage() {
  const router = useRouter();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [importedCaCertPem, setImportedCaCertPem] = useState('');
  const [entries, decodeEntries] = useDecodedCertificatePems();
  // Import outcome per certificate PEM, so rows keep their status while the text is edited.
  const [statuses, setStatuses] = useState<Record<string, ImportBatchStatus>>({});

  const isBatch = entries.length > 1;
  const invalidCount = entries.filter(entry => entry.info.error).length;
  const certificateError = entries.length === 0
    ? 'Certificate: Certification Authority Certificate is required.'
    : invalidCount > 0
      ? isBatch
        ? `Certificate: ${invalidCount} of ${entries.length} certificates are not valid PEM certificates; remove them to continue.`
        : 'Certificate: Certification Authority Certificate must contain valid PEM certificate data.'
      : null;
  const validationErrors = certificateError ? [certificateError] : [];

  const handleImportedCertPemChange = (pem: string) => {
    setImportedCaCertPem(pem);
    void decodeEntries(pem);
  };

  const handleRemoveEntry = (pem: string) => {
    handleImportedCertPemChange(entries.filter(entry => entry.pem !== pem).map(entry => entry.pem).join('\n'));
  };

  const setStatus = (pem: string, status: ImportBatchStatus) =>
    setStatuses(previous => ({ ...previous, [pem]: status }));

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (validationErrors.length > 0) {
      sileo.error({ title: "Validation Error", description: validationErrors[0] });
      return;
    }

    setIsSubmitting(true);
    let failed = 0;
    for (const entry of entries) {
      if (statuses[entry.pem]?.state === 'success') continue;

      setStatus(entry.pem, { state: 'importing' });
      const payload: ImportCaPayload = {
        engine_id: '',
        private_key: '',
        ca: pemToBase64(entry.pem),
        ca_chain: [],
        ca_type: "EXTERNAL_PUBLIC",
        parent_id: '',
      };
      try {
        await importCa(payload);
        setStatus(entry.pem, { state: 'success' });
      } catch (error: any) {
        console.error("Public CA Import API Error:", error);
        failed += 1;
        setStatus(entry.pem, { state: 'error', message: error.message });
        if (!isBatch) sileo.error({ title: "Import Failed", description: error.message });
      }
    }
    setIsSubmitting(false);

    if (failed === 0) {
      sileo.success({
        title: isBatch ? "Public Certification Authorities Import Successful" : "Public Certification Authority Import Successful",
        description: isBatch
          ? `${entries.length} Public Certification Authorities have been imported.`
          : `Public Certification Authority "${caLabel(entries[0])}" has been imported.`,
      });
      router.push('/certificate-authorities');
    } else if (isBatch) {
      sileo.error({
        title: "Import Incomplete",
        description: `${failed} of ${entries.length} certificates could not be imported. Fix or remove them and submit again to retry.`,
      });
    }
  };

  const breadcrumbItems = [
    { label: 'Home', href: '/' },
    { label: 'Certificate Authorities', href: '/certificate-authorities' },
    { label: 'New', href: '/certificate-authorities/new' },
    { label: 'Import (Public)' },
  ];

  const singleCertInfo = !isBatch && entries[0] && !entries[0].info.error ? entries[0].info : null;
  const singleCertError = !isBatch ? entries[0]?.info.error : undefined;

  return (
    <BreadcrumbPage items={breadcrumbItems} className="space-y-5 pb-8">
      <div className="w-[80%] mx-auto space-y-5 mb-8">
        <div className="flex justify-end mb-4">
          <Button variant="ghost" onClick={() => router.push('/certificate-authorities/new')} className="text-muted-foreground hover:text-foreground">
            Change creation method <ArrowLeft className="ml-1.5 h-3.5 w-3.5 rotate-180" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-0">

          {/* ── Page header ── */}
          <div className="pb-8 border-b">
            <h1 className="text-2xl font-bold">Import Certification Authority Certificate Only (no Private Key)</h1>
            <p className="text-sm text-muted-foreground mt-1.5 max-w-2xl">
              Import an existing CA certificate for trust anchor or reference purposes. LamassuIoT will not be able to sign certificates with this CA.
            </p>
          </div>

          {/* ── Certificate ── */}
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-3 py-8">
            <div>
              <p className="font-semibold">Certificate</p>
              <p className="text-sm text-muted-foreground mt-1">Paste one or more PEM-encoded CA certificates, or drag &amp; drop PEM or DER files onto the field to import several at once. Only the public certificate is needed for this import type.</p>
            </div>
            <div className="space-y-4 lg:col-span-2">
              <div className="space-y-1.5">
                <Label htmlFor="importedCaCertPem">Certification Authority Certificates (PEM)</Label>
                <CertificatePemTextarea
                  id="importedCaCertPem"
                  placeholder="Paste the CA certificate PEM here (or several, one after another)..."
                  rows={8}
                  required
                  multipleFiles
                  disabled={isSubmitting}
                  className="font-mono"
                  value={importedCaCertPem}
                  onValueChange={handleImportedCertPemChange}
                  aria-invalid={!!certificateError}
                  aria-describedby={certificateError ? 'import-public-certificate-error' : undefined}
                />
                {certificateError && (
                  <FormFieldError
                    id="import-public-certificate-error"
                    title={importedCaCertPem.trim() ? 'Invalid CA Certificate.' : 'CA Certificate required.'}
                    description={importedCaCertPem.trim() ? 'Provide valid PEM certificate data.' : 'Paste the PEM value before importing.'}
                  />
                )}
              </div>
              {singleCertError && (
                <Alert variant="destructive">{singleCertError}</Alert>
              )}
            </div>
          </div>

          {singleCertInfo && (
            <>
              <Separator />
              <DecodedCertificateSections info={singleCertInfo} expectCa />
            </>
          )}

          {isBatch && (
            <ImportBatchList entries={entries} statuses={statuses} disabled={isSubmitting} onRemove={handleRemoveEntry} />
          )}

          <Separator />

          <div className="space-y-3 pt-6">
            <FormValidationSummary errors={validationErrors} />
            <div className="flex justify-end">
              <Button type="submit" disabled={isSubmitting || validationErrors.length > 0}>
                {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PlusCircle className="mr-2 h-4 w-4" />}
                {isSubmitting ? 'Importing...' : isBatch ? `Import ${entries.length} Public Certificates` : 'Import Public Certificate'}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </BreadcrumbPage>
  );
}
