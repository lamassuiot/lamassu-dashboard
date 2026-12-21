import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { SigningProfileSelector } from './SigningProfileSelector';

const renderInline = (keyUsagesLockedNote?: string) =>
  render(
    <SigningProfileSelector
      profileMode="inline"
      onProfileModeChange={vi.fn()}
      availableProfiles={[]}
      isLoadingProfiles={false}
      selectedProfileId={null}
      onProfileIdChange={vi.fn()}
      inlineModeEnabled
      createModeEnabled={false}
      validity={{ type: 'Duration', durationValue: '1y' }}
      onValidityChange={vi.fn()}
      keyUsages={['KeyEncipherment']}
      onKeyUsageChange={vi.fn()}
      keyUsagesLockedNote={keyUsagesLockedNote}
      extendedKeyUsages={[]}
      onExtendedKeyUsageChange={vi.fn()}
    />,
  );

describe('SigningProfileSelector key usages', () => {
  it('lets key usages be edited by default', () => {
    renderInline();

    expect(screen.getByRole('checkbox', { name: 'Key Encipherment' })).toBeEnabled();
  });

  it('disables key usages and explains why when locked', () => {
    renderInline('Locked for testing.');

    expect(screen.getByRole('checkbox', { name: 'Key Encipherment' })).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: 'Digital Signature' })).toBeDisabled();
    expect(screen.getByText('Locked for testing.')).toBeInTheDocument();
  });
});
