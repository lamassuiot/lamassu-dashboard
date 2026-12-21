'use client';

import React, { useEffect, useState } from 'react';
import { Check, Copy, Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';
import { sileo } from '@/lib/toast';

const MASK = '•'.repeat(32);

const ACTION_BUTTON =
  'inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

interface SecretValueProps {
  label: string;
  value: string;
  className?: string;
}

/** Sensitive value that stays masked until revealed. Copying works while masked; there is no download. */
export function SecretValue({ label, value, className }: Readonly<SecretValueProps>) {
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setRevealed(false);
  }, [value]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      sileo.error({ title: 'Copy failed' });
    }
  };

  return (
    <div className={cn('overflow-hidden rounded-lg border bg-muted/30', className)}>
      <div className="flex h-9 items-center gap-2 border-b bg-background pl-3 pr-1.5">
        <span className="flex-1 truncate text-xs font-medium">{label}</span>
        <button
          type="button"
          className={ACTION_BUTTON}
          onClick={() => setRevealed((current) => !current)}
          aria-pressed={revealed}
          aria-label={`${revealed ? 'Hide' : 'Reveal'} ${label}`}
        >
          {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          <span>{revealed ? 'Hide' : 'Reveal'}</span>
        </button>
        <button type="button" className={ACTION_BUTTON} onClick={handleCopy} aria-label={`Copy ${label}`}>
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <p
        className="break-all px-4 py-3 font-mono text-xs leading-5"
        data-testid="secret-value"
        aria-live="polite"
      >
        {revealed ? value : MASK}
      </p>
    </div>
  );
}
