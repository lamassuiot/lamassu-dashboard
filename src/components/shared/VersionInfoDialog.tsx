
'use client';

import React, { useState, useCallback } from 'react';
import { Copy, Check } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { VersionInfo } from '@/lib/version';
import { DateDisplay } from '@/components/shared/DateDisplay';

interface VersionInfoContentProps {
  versionInfo: VersionInfo;
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(value).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }, [value]);

  return (
    <button
      onClick={handleCopy}
      className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity ml-2 text-muted-foreground hover:text-foreground"
      aria-label="Copy to clipboard"
    >
      {copied ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
    </button>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 py-3">
      <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60">
        {children}
      </span>
      <div className="flex-1 h-px bg-border" />
    </div>
  );
}

function PropertyRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="group flex items-center justify-between py-2.5 px-1 rounded hover:bg-muted/40 transition-colors">
      <span className="text-sm text-muted-foreground w-36 shrink-0">{label}</span>
      <div className="flex min-w-0 items-center justify-end">{children}</div>
    </div>
  );
}

export const VersionInfoContent: React.FC<VersionInfoContentProps> = ({ versionInfo }) => {
  return (
    <>
        {/* Body */}
        <div className="px-5 pb-4 pt-1">
          <SectionLabel>Release</SectionLabel>

          <PropertyRow label="Version">
            <span className="font-mono text-sm text-foreground">{versionInfo.version}</span>
            <CopyButton value={versionInfo.version} />
          </PropertyRow>

          <PropertyRow label="Build Number">
            <span className="font-mono text-sm text-foreground">#{versionInfo.buildNumber}</span>
            <CopyButton value={versionInfo.buildNumber} />
          </PropertyRow>

          <PropertyRow label="Build Time">
            <DateDisplay date={versionInfo.buildTime} showRelative className="text-sm" relativeClassName="text-xs" />
          </PropertyRow>

          <SectionLabel>Source Control</SectionLabel>

          <PropertyRow label="Branch">
            <span className="font-mono text-sm text-foreground">{versionInfo.branch}</span>
            <CopyButton value={versionInfo.branch} />
          </PropertyRow>

          <PropertyRow label="Short SHA">
            <Badge variant="secondary" className="font-mono">
              {versionInfo.shortCommit}
            </Badge>
            <CopyButton value={versionInfo.shortCommit} />
          </PropertyRow>
        </div>

    </>
  );
};
