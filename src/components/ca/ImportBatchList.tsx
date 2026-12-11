'use client';

import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, Loader2, X, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { ExpandCollapseAllButton } from '@/components/shared/TreeTable';
import { DecodedCertificateSections } from '@/components/shared/DecodedCertificateSections';
import type { DecodedCertificateEntry } from '@/hooks/useDecodedCertificatePems';

export type ImportBatchStatus = { state: 'importing' | 'success' } | { state: 'error'; message: string };

interface ImportBatchListProps {
  entries: readonly DecodedCertificateEntry[];
  statuses: Readonly<Record<string, ImportBatchStatus>>;
  disabled?: boolean;
  onRemove: (pem: string) => void;
}

function StatusBadge({ status }: Readonly<{ status?: ImportBatchStatus }>) {
  if (status?.state === 'importing') {
    return <Badge variant="info"><Loader2 className="animate-spin" />Importing</Badge>;
  }
  if (status?.state === 'success') {
    return <Badge variant="success"><CheckCircle2 />Imported</Badge>;
  }
  if (status?.state === 'error') {
    return <Badge variant="destructive"><XCircle />Failed</Badge>;
  }
  return null;
}

/**
 * One block per certificate of a batch import, laid out like a single import: a header (name,
 * import status, remove button) above the certificate's own full decoding. A chevron in the header
 * collapses the decoding; blocks start expanded.
 */
export function ImportBatchList({ entries, statuses, disabled, onRemove }: Readonly<ImportBatchListProps>) {
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());

  const toggle = (pem: string) => setCollapsed(previous => {
    const next = new Set(previous);
    if (!next.delete(pem)) next.add(pem);
    return next;
  });

  const allCollapsed = entries.every(({ pem }) => collapsed.has(pem));
  const toggleAll = () => setCollapsed(allCollapsed ? new Set() : new Set(entries.map(({ pem }) => pem)));

  return (
    <div aria-label="Certificates to import">
      {/* Sticky within the list, so it stays reachable while scrolling through the decodings. */}
      <div className="sticky top-0 z-10 flex justify-end bg-background/95 py-2 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <ExpandCollapseAllButton allCollapsed={allCollapsed} onToggle={toggleAll} />
      </div>
      {entries.map(({ pem, info }, index) => {
        const status = statuses[pem];
        const isOpen = !collapsed.has(pem);
        const contentId = `batch-ca-${index}-details`;
        return (
          <section key={pem} aria-label={`Certificate ${index + 1} of ${entries.length}`}>
            <Separator />
            <div className={cn('flex items-start gap-3 pt-6', !isOpen && 'pb-6')}>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="-ml-2 shrink-0 text-muted-foreground"
                aria-expanded={isOpen}
                aria-controls={contentId}
                aria-label={`${isOpen ? 'Collapse' : 'Expand'} certificate ${index + 1}`}
                onClick={() => toggle(pem)}
              >
                <ChevronDown className={cn('h-4 w-4 transition-transform', !isOpen && '-rotate-90')} />
              </Button>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Certification Authority {index + 1} of {entries.length}
                </p>
                <h2 className="truncate text-lg font-semibold">
                  {info.error ? 'Invalid certificate' : info.subjectFields?.cn || '(no common name)'}
                </h2>
                {status?.state === 'error' && <p className="text-sm text-destructive">{status.message}</p>}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {!info.error && !info.isCa && <Badge variant="warning">Not a CA</Badge>}
                <StatusBadge status={status} />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={disabled || status?.state === 'success'}
                  onClick={() => onRemove(pem)}
                  aria-label={`Remove certificate ${index + 1}`}
                >
                  <X className="mr-1.5 h-3.5 w-3.5" />Remove
                </Button>
              </div>
            </div>
            <div id={contentId} hidden={!isOpen}>
              {info.error ? (
                <Alert variant="destructive" className="mt-4">{info.error}</Alert>
              ) : (
                <DecodedCertificateSections info={info} expectCa />
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
