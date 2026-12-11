'use client';

import React, { useRef, useState, type KeyboardEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { X as XIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface TagInputProps {
  value: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
  className?: string;
  id?: string;
  showHint?: boolean;
  hint?: string;
  disabled?: boolean;
  /** Shown inside the field at the right, e.g. a saving spinner. */
  trailing?: React.ReactNode;
  /** Monospace badges, for identifiers such as aliases. */
  mono?: boolean;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
}

/**
 * A text field that holds a list of values as badges. Enter adds the typed value; Backspace or Delete on an empty
 * field removes the last badge; ← and → move between badges, and Backspace or Delete removes the focused one. Each
 * badge also has a remove button.
 */
export const TagInput: React.FC<TagInputProps> = ({
  value,
  onChange,
  placeholder = "Add tags...",
  className,
  id,
  showHint = true,
  hint = "Press Enter to add. Backspace removes the last one.",
  disabled = false,
  trailing,
  mono = false,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
}) => {
  const [inputValue, setInputValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const badgeRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const tags = Array.isArray(value) ? value : [];
  const inputId = id || 'tag-input-field';

  const focusBadge = (index: number) => {
    if (index < 0) return;
    if (index >= tags.length) inputRef.current?.focus();
    else badgeRefs.current[index]?.focus();
  };

  const removeAt = (index: number, refocus: 'input' | 'previous' = 'input') => {
    onChange(tags.filter((_, i) => i !== index));
    // Keep the keyboard where the user is: on the previous badge, or back in the field.
    requestAnimationFrame(() => {
      if (refocus === 'previous' && index > 0) badgeRefs.current[index - 1]?.focus();
      else inputRef.current?.focus();
    });
  };

  const add = () => {
    const newTag = inputValue.trim();
    if (newTag && !tags.includes(newTag)) onChange([...tags, newTag]);
    setInputValue('');
  };

  const handleInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      if (inputValue.trim() === '') return;
      e.preventDefault();
      add();
    } else if ((e.key === 'Backspace' || e.key === 'Delete') && inputValue === '' && tags.length > 0) {
      e.preventDefault();
      removeAt(tags.length - 1);
    } else if (e.key === 'ArrowLeft' && e.currentTarget.selectionStart === 0 && tags.length > 0) {
      e.preventDefault();
      focusBadge(tags.length - 1);
    }
  };

  const handleBadgeKeyDown = (e: KeyboardEvent<HTMLSpanElement>, index: number) => {
    switch (e.key) {
      case 'Backspace':
      case 'Delete':
        e.preventDefault();
        removeAt(index, e.key === 'Backspace' ? 'previous' : 'input');
        break;
      case 'ArrowLeft':
        e.preventDefault();
        focusBadge(index - 1);
        break;
      case 'ArrowRight':
        e.preventDefault();
        focusBadge(index + 1);
        break;
    }
  };

  return (
    <div className={cn("space-y-2", className)}>
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- mouse shortcut to focus the field; the input itself is reachable by keyboard */}
      <div
        onClick={() => inputRef.current?.focus()}
        aria-invalid={ariaInvalid}
        className={cn(
          "flex min-h-9 w-full cursor-text flex-wrap items-center gap-1.5 rounded-2xl border border-transparent bg-input/50 px-2.5 py-1.5 transition-[color,box-shadow] duration-200 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30",
          ariaInvalid && "border-destructive ring-3 ring-destructive/20",
          disabled && "cursor-not-allowed opacity-60",
        )}
      >
        {tags.map((tag, index) => (
          <Badge
            key={tag}
            ref={el => { badgeRefs.current[index] = el; }}
            variant="secondary"
            tabIndex={disabled ? undefined : -1}
            onKeyDown={e => handleBadgeKeyDown(e, index)}
            aria-label={`${tag}. Press Backspace or Delete to remove it.`}
            className={cn(
              "group/tag gap-0.5 pr-1 outline-none focus-visible:ring-2 focus-visible:ring-ring",
              mono && "font-mono",
            )}
          >
            {tag}
            {!disabled && (
              <button
                type="button"
                tabIndex={-1}
                onClick={e => { e.stopPropagation(); removeAt(index); }}
                aria-label={`Remove ${tag}`}
                className="flex size-3.5 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive group-focus-visible/tag:text-destructive"
              >
                <XIcon className="size-3" />
              </button>
            )}
          </Badge>
        ))}
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          value={inputValue}
          onChange={e => setInputValue(e.target.value)}
          onKeyDown={handleInputKeyDown}
          placeholder={tags.length === 0 ? placeholder : ""}
          disabled={disabled}
          className="min-w-24 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
          autoComplete="off"
          aria-invalid={ariaInvalid}
          aria-describedby={ariaDescribedBy}
        />
        {trailing}
      </div>
      {showHint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
};
