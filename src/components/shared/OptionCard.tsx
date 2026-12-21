'use client';

import React from 'react';
import { cn } from '@/lib/utils';

export interface OptionCardProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'type'> {
  icon: React.ElementType;
  label: string;
  description?: string;
  /** Shown under the description, e.g. a status or why the option is disabled. */
  badge?: React.ReactNode;
  /** Highlights the card as the current choice. */
  selected?: boolean;
}

/** Bordered card with an icon, a title and a description: one option of a `CardSelector`, or a standalone action. */
export function OptionCard({ icon: Icon, label, description, badge, selected = false, disabled, className, ...props }: Readonly<OptionCardProps>) {
  return (
    <button
      type="button"
      disabled={disabled}
      className={cn(
        "flex flex-col items-start gap-1 rounded-lg border-2 p-4 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        selected
          ? "border-primary bg-primary/5"
          : "border-border bg-background hover:border-muted-foreground/50 hover:bg-muted/30",
        disabled && "opacity-60 cursor-not-allowed hover:border-border hover:bg-background",
        className,
      )}
      {...props}
    >
      {/* Top-aligned so a title that wraps keeps its icon on the first line. */}
      <div className="flex items-start gap-2">
        <Icon className={cn("h-5 w-5 shrink-0",selected ? "text-primary" : "text-muted-foreground")} />
        <span className={cn("font-semibold text-sm", selected ? "text-primary" : "text-foreground")}>
          {label}
        </span>
      </div>
      {description && (
        <p className="text-xs text-muted-foreground leading-snug">{description}</p>
      )}
      {badge && <div className="mt-1">{badge}</div>}
    </button>
  );
}
