'use client';

import * as React from 'react';
import { CaretDownIcon } from '@phosphor-icons/react';
import { Input } from '@/components/ui/input';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

export interface ComboboxOption {
  value: string;
  description?: string;
}

type NativeInputProps = Omit<
  React.ComponentProps<'input'>,
  'value' | 'defaultValue' | 'onChange' | 'role' | 'className' | 'type'
>;

interface ComboboxInputProps extends NativeInputProps {
  value: string;
  onValueChange: (value: string) => void;
  options: ComboboxOption[];
  /** Classes for the wrapper (layout: grid spans, widths). */
  className?: string;
  /** Classes for the text input itself. */
  inputClassName?: string;
  /** Shown when the typed text matches no suggestion. Receives the typed text. */
  customValueHint?: (value: string) => React.ReactNode;
}

/**
 * Free-text input with a suggestion list. Picking a suggestion fills the input,
 * but any typed value is kept as-is, so callers can accept values outside the list.
 */
export function ComboboxInput({
  value,
  onValueChange,
  options,
  className,
  inputClassName,
  customValueHint,
  disabled,
  onKeyDown,
  onBlur,
  onFocus,
  ...inputProps
}: ComboboxInputProps) {
  const [open, setOpen] = React.useState(false);
  const [filtering, setFiltering] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(-1);
  const anchorRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const listboxId = React.useId();

  const query = value.trim().toLowerCase();
  const visibleOptions = React.useMemo(() => {
    if (!filtering || !query) return options;
    return options.filter(
      (option) =>
        option.value.toLowerCase().includes(query) ||
        option.description?.toLowerCase().includes(query),
    );
  }, [filtering, options, query]);

  const optionId = (index: number) => `${listboxId}-option-${index}`;
  const showCustomHint = !!customValueHint && !!query && visibleOptions.length === 0;
  const hasContent = visibleOptions.length > 0 || showCustomHint;

  React.useEffect(() => {
    if (!open || activeIndex < 0) return;
    document.getElementById(optionId(activeIndex))?.scrollIntoView?.({ block: 'nearest' });
    // optionId only depends on listboxId, which is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex, open]);

  const openList = () => {
    if (disabled) return;
    setFiltering(false);
    setActiveIndex(-1);
    setOpen(true);
  };

  const closeList = () => {
    setOpen(false);
    setActiveIndex(-1);
  };

  const select = (option: ComboboxOption) => {
    onValueChange(option.value);
    closeList();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;

    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        if (!open) {
          openList();
          setActiveIndex(event.key === 'ArrowDown' ? 0 : options.length - 1);
          return;
        }
        if (visibleOptions.length === 0) return;
        const step = event.key === 'ArrowDown' ? 1 : -1;
        setActiveIndex((current) => (current + step + visibleOptions.length) % visibleOptions.length);
        return;
      }
      case 'Enter':
        if (open && activeIndex >= 0 && visibleOptions[activeIndex]) {
          event.preventDefault();
          select(visibleOptions[activeIndex]);
        }
        return;
      case 'Escape':
        if (open) {
          event.preventDefault();
          event.stopPropagation();
          closeList();
        }
        return;
      case 'Tab':
        closeList();
        return;
    }
  };

  const activeDescendant = open && activeIndex >= 0 && visibleOptions[activeIndex] ? optionId(activeIndex) : undefined;

  return (
    <Popover open={open && hasContent} onOpenChange={(next) => (next ? openList() : closeList())}>
      <PopoverAnchor asChild>
        <div ref={anchorRef} className={cn('relative', className)}>
          <Input
            {...inputProps}
            ref={inputRef}
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={open && hasContent}
            aria-controls={open && hasContent ? listboxId : undefined}
            aria-activedescendant={activeDescendant}
            autoComplete="off"
            disabled={disabled}
            value={value}
            className={cn('pr-8', inputClassName)}
            onChange={(event) => {
              onValueChange(event.target.value);
              setFiltering(true);
              setActiveIndex(-1);
              setOpen(true);
            }}
            onFocus={(event) => {
              onFocus?.(event);
              openList();
            }}
            onBlur={(event) => {
              onBlur?.(event);
              closeList();
            }}
            onClick={() => {
              if (!open) openList();
            }}
            onKeyDown={handleKeyDown}
          />
          <button
            type="button"
            tabIndex={-1}
            aria-label={open ? 'Hide suggestions' : 'Show suggestions'}
            disabled={disabled}
            className="absolute inset-y-0 right-0 flex w-8 items-center justify-center text-muted-foreground transition-colors hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
            onMouseDown={(event) => {
              // Keep focus in the input so blur does not race the toggle.
              event.preventDefault();
              if (open) {
                closeList();
              } else {
                inputRef.current?.focus();
                openList();
              }
            }}
          >
            <CaretDownIcon className={cn('size-4 transition-transform duration-200', open && hasContent && 'rotate-180')} />
          </button>
        </div>
      </PopoverAnchor>

      <PopoverContent
        align="start"
        sideOffset={4}
        className="max-h-64 w-(--radix-popover-trigger-width) min-w-56 gap-0 overflow-y-auto rounded-2xl p-1"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={(event) => {
          if (anchorRef.current?.contains(event.target as Node)) event.preventDefault();
        }}
      >
        {visibleOptions.length > 0 && (
          <ul id={listboxId} role="listbox" aria-label="Suggestions">
            {visibleOptions.map((option, index) => {
              const selected = option.value === value;
              const active = index === activeIndex;
              return (
                // Focus stays on the input; keyboard selection is handled there via aria-activedescendant.
                // eslint-disable-next-line jsx-a11y/click-events-have-key-events
                <li
                  key={option.value}
                  id={optionId(index)}
                  role="option"
                  aria-selected={selected}
                  className={cn(
                    'flex min-h-7 cursor-default items-baseline justify-between gap-3 rounded-xl px-2 py-1.5 text-sm select-none',
                    active && 'bg-accent text-accent-foreground',
                  )}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseMove={() => setActiveIndex(index)}
                  onClick={() => select(option)}
                >
                  <span className={cn('font-mono', selected && 'font-semibold')}>{option.value}</span>
                  {option.description && (
                    <span className="truncate text-xs text-muted-foreground">{option.description}</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {showCustomHint && (
          <p className="px-2 py-1.5 text-xs text-muted-foreground">{customValueHint(value.trim())}</p>
        )}
      </PopoverContent>
    </Popover>
  );
}
