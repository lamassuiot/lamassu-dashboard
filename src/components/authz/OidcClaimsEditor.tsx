'use client';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Plus, X } from 'lucide-react';
import type { ClaimCondition } from '@/types/authz';
import { FormFieldError } from '@/components/shared/FormValidationSummary';
import { ComboboxInput, type ComboboxOption } from '@/components/shared/ComboboxInput';
import { cn } from '@/lib/utils';

interface OidcClaimsEditorProps {
  claims: ClaimCondition[];
  disabled?: boolean;
  onAdd: () => void;
  onRemove: (index: number) => void;
  onUpdate: (index: number, field: keyof ClaimCondition, value: string) => void;
}

// Suggestions only: any claim name present in the token can be typed.
const COMMON_CLAIMS: ComboboxOption[] = [
  { value: 'sub', description: 'Subject identifier' },
  { value: 'email', description: 'Email address' },
  { value: 'email_verified', description: 'Email verified' },
  { value: 'preferred_username', description: 'Username' },
  { value: 'name', description: 'Full name' },
  { value: 'groups', description: 'Group memberships' },
  { value: 'roles', description: 'Assigned roles' },
  { value: 'realm_access.roles', description: 'Keycloak realm roles' },
  { value: 'client_id', description: 'OAuth client ID' },
  { value: 'azp', description: 'Authorized party' },
  { value: 'scope', description: 'Granted scopes' },
  { value: 'aud', description: 'Audience' },
  { value: 'iss', description: 'Issuer' },
];

const OPERATOR_LABEL: Record<ClaimCondition['operator'], string> = {
  equals: 'equals',
  contains: 'contains',
  matches: 'matches regex',
};

const VALUE_PLACEHOLDER: Record<ClaimCondition['operator'], string> = {
  equals: 'alice@example.com',
  contains: 'admins',
  matches: '^[a-z]+@example\\.com$',
};

// Row layout: connector · claim · operator · value · remove.
// Below `sm` the claim and operator take full rows and value shares a row with remove.
const ROW_GRID =
  'grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:grid-cols-[2.75rem_minmax(0,1fr)_9.5rem_minmax(0,1.4fr)_2rem] sm:items-center';

export function OidcClaimsEditor({ claims, disabled, onAdd, onRemove, onUpdate }: OidcClaimsEditorProps) {
  if (claims.length === 0) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">
          Match incoming JWTs by their claims. Every condition must hold.
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={onAdd}
          disabled={disabled}
          aria-invalid
          aria-describedby="oidc-claims-required-error"
          className="h-auto w-full justify-start border-dashed py-3 text-sm text-muted-foreground"
        >
          <Plus className="mr-2 h-3.5 w-3.5" />
          Add claim condition
        </Button>
        <FormFieldError
          id="oidc-claims-required-error"
          title="Claim condition required."
          description="Add at least one to identify this principal."
        />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Match incoming JWTs by their claims. Every condition must hold.
      </p>

      <div className="space-y-2">
        <div
          aria-hidden
          className={cn(ROW_GRID, 'hidden px-px text-xs font-medium text-muted-foreground sm:grid')}
        >
          <span />
          <span>Claim</span>
          <span>Operator</span>
          <span>Value</span>
          <span />
        </div>

        <ul className="space-y-2">
          {claims.map((claim, index) => {
            const missingClaim = !claim.claim.trim();
            const missingValue = !claim.value.trim();
            const errorId = `oidc-claim-${index}-error`;
            const hintId = `oidc-claim-${index}-hint`;
            const describedBy = [missingClaim || missingValue ? errorId : null, claim.operator === 'matches' ? hintId : null]
              .filter(Boolean)
              .join(' ') || undefined;

            return (
              <li key={index} className="space-y-1.5">
                <div className={ROW_GRID}>
                  <span
                    aria-hidden
                    className="hidden font-mono text-xs uppercase tracking-wide text-muted-foreground sm:block sm:text-right"
                  >
                    {index === 0 ? 'where' : 'and'}
                  </span>

                  <ComboboxInput
                    aria-label={`Condition ${index + 1} claim`}
                    placeholder="Pick or type a claim"
                    value={claim.claim}
                    onValueChange={(value) => onUpdate(index, 'claim', value)}
                    options={COMMON_CLAIMS}
                    customValueHint={(value) => (
                      <>Custom claim <code className="font-mono text-foreground">{value}</code></>
                    )}
                    required
                    disabled={disabled}
                    spellCheck={false}
                    className="col-span-2 sm:col-span-1"
                    inputClassName="font-mono text-sm placeholder:font-sans"
                    aria-invalid={missingClaim}
                    aria-describedby={describedBy}
                  />

                  <Select
                    value={claim.operator}
                    onValueChange={(value: ClaimCondition['operator']) => onUpdate(index, 'operator', value)}
                    disabled={disabled}
                  >
                    <SelectTrigger
                      aria-label={`Condition ${index + 1} operator`}
                      className="col-span-2 text-sm sm:col-span-1"
                    >
                      <SelectValue>{OPERATOR_LABEL[claim.operator]}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="equals">equals</SelectItem>
                      <SelectItem value="contains">contains</SelectItem>
                      <SelectItem value="matches">matches regex</SelectItem>
                    </SelectContent>
                  </Select>

                  <Input
                    aria-label={`Condition ${index + 1} value`}
                    placeholder={VALUE_PLACEHOLDER[claim.operator]}
                    value={claim.value}
                    onChange={(e) => onUpdate(index, 'value', e.target.value)}
                    required
                    disabled={disabled}
                    spellCheck={false}
                    autoComplete="off"
                    className="font-mono text-sm"
                    aria-invalid={missingValue}
                    aria-describedby={describedBy}
                  />

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove condition ${index + 1}`}
                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    onClick={() => onRemove(index)}
                    disabled={disabled}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                {(missingClaim || missingValue || claim.operator === 'matches') && (
                  <div className="space-y-1 sm:pl-[3.25rem]">
                    {(missingClaim || missingValue) && (
                      <FormFieldError
                        id={errorId}
                        title={
                          missingClaim && missingValue
                            ? 'Claim and value required.'
                            : missingClaim
                              ? 'Claim required.'
                              : 'Value required.'
                        }
                      />
                    )}
                    {claim.operator === 'matches' && (
                      <p id={hintId} className="text-xs text-muted-foreground">
                        Regular expression. Check that it is valid before saving.
                      </p>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={onAdd}
        disabled={disabled}
        className="-ml-2 text-muted-foreground hover:text-foreground sm:ml-[3.25rem]"
      >
        <Plus className="mr-1.5 h-3.5 w-3.5" />
        Add condition
      </Button>
    </div>
  );
}
