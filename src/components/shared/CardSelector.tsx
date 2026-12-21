'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { Label } from '@/components/ui/label';
import { OptionCard } from '@/components/shared/OptionCard';

export interface CardSelectorOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  icon: React.ElementType;
  /** Disables just this option (e.g. a feature the backend has not enabled). */
  disabled?: boolean;
  /** Shown under the description, e.g. to explain why the option is disabled. */
  badge?: React.ReactNode;
}

interface CardSelectorProps<T extends string = string> {
  value: T;
  onChange: (value: T) => void;
  options: CardSelectorOption<T>[];
  label?: string;
  columns?: number;
  disabled?: boolean;
  className?: string;
}

export function CardSelector<T extends string = string>({
  value,
  onChange,
  options,
  label,
  columns,
  disabled = false,
  className,
}: CardSelectorProps<T>) {
  const cols = columns ?? options.length;
  const gridClass =
    cols === 2 ? 'grid-cols-2'
    : cols === 3 ? 'grid-cols-3'
    : cols === 4 ? 'grid-cols-4'
    : 'grid-cols-2';

  return (
    <div className={cn("space-y-2", className)}>
      {label && <Label className="font-semibold">{label}</Label>}
      <div className={cn("grid gap-3", gridClass)}>
        {options.map((opt) => {
          const selected = value === opt.value;
          const isDisabled = disabled || !!opt.disabled;
          return (
            <OptionCard
              key={opt.value}
              icon={opt.icon}
              label={opt.label}
              description={opt.description}
              badge={opt.badge}
              selected={selected}
              disabled={isDisabled}
              aria-pressed={selected}
              onClick={() => !isDisabled && onChange(opt.value)}
            />
          );
        })}
      </div>
    </div>
  );
}
