'use client';

import React, { useState, useCallback, useEffect } from 'react';
import { Copy, Check, GitBranch, GitCommitHorizontal, Hash, Clock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { VersionInfo } from '@/lib/version';
import { DateDisplay } from '@/components/shared/DateDisplay';

interface VersionInfoContentProps {
  versionInfo: VersionInfo;
}

function useCopied(value: string) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = useCallback(() => {
    navigator.clipboard.writeText(value).then(() => setCopied(true)).catch(() => {});
  }, [value]);

  return { copied, copy };
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const { copied, copy } = useCopied(value);

  return (
    <button
      type="button"
      onClick={copy}
      className="ml-1.5 rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
      aria-label={`Copy ${label}`}
    >
      {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
    </button>
  );
}

function DetailItem({ icon: Icon, label, children }: { icon: React.ElementType; label: string; children: React.ReactNode }) {
  return (
    <div className="group min-w-0">
      <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground/70" aria-hidden />
        {label}
      </dt>
      <dd className="mt-1 flex min-w-0 items-center">{children}</dd>
    </div>
  );
}

export const VersionInfoContent: React.FC<VersionInfoContentProps> = ({ versionInfo }) => {
  const summary = [
    `${versionInfo.appName} ${versionInfo.version}`,
    `Build: #${versionInfo.buildNumber}`,
    `Built: ${versionInfo.buildTime}`,
    `Branch: ${versionInfo.branch}`,
    `Commit: ${versionInfo.commit}${versionInfo.isDirty ? ' (dirty)' : ''}`,
  ].join('\n');
  const { copied, copy } = useCopied(summary);

  return (
    <div className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-start sm:gap-6">
      <div className="shrink-0">
        <div className="flex items-center gap-2.5">
          <span className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
            {versionInfo.version}
          </span>
          <Badge
            variant={versionInfo.isDirty ? 'warning' : 'success'}
            dot
            title={versionInfo.isDirty ? `Built with uncommitted changes; may not match commit ${versionInfo.shortCommit}` : 'Built from a clean commit'}
          >
            {versionInfo.isDirty ? 'Dirty' : 'Clean'}
          </Badge>
        </div>
        <Button variant="ghost" size="sm" onClick={copy} className="-ml-2 mt-1 h-7 px-2 text-xs text-muted-foreground">
          {copied ? <Check className="mr-1 h-3 w-3 text-emerald-500" /> : <Copy className="mr-1 h-3 w-3" />}
          {copied ? 'Copied' : 'Copy details'}
        </Button>
      </div>

      <dl className="grid min-w-0 flex-1 grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
        <DetailItem icon={Hash} label="Build Number">
          <span className="truncate font-mono text-sm text-foreground" title={versionInfo.buildNumber}>#{versionInfo.buildNumber}</span>
          <CopyButton value={versionInfo.buildNumber} label="build number" />
        </DetailItem>
        <DetailItem icon={Clock} label="Build Time">
          <DateDisplay date={versionInfo.buildTime} showRelative className="text-sm" relativeClassName="text-xs" />
        </DetailItem>
        <DetailItem icon={GitBranch} label="Branch">
          <span className="truncate font-mono text-sm text-foreground" title={versionInfo.branch}>{versionInfo.branch}</span>
          <CopyButton value={versionInfo.branch} label="branch" />
        </DetailItem>
        <DetailItem icon={GitCommitHorizontal} label="Commit">
          <Badge variant="secondary" className="font-mono" title={versionInfo.commit}>
            {versionInfo.shortCommit}
          </Badge>
          <CopyButton value={versionInfo.commit} label="commit" />
        </DetailItem>
      </dl>
    </div>
  );
};
