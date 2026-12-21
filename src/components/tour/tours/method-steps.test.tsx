import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import CreateCaHubPage from '@/app/certificate-authorities/new/page';
import IssueCertificateFormClient from '@/app/certificate-authorities/issue-certificate/IssueCertificateFormClient';
import { resolveTourValue, type TourDefinition } from '../types';
import { createCaTour } from './create-ca';
import { issuanceTour } from './issue-certificate';

// The method options take their `data-method-option` value from the page's option IDs, which the selectors test
// cannot read from the sources. Render the real method pages and look for the guides' targets there.

vi.mock('@/lib/ca-data', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/ca-data')>()),
  fetchAndProcessCAs: vi.fn(async () => []),
  fetchSigningProfiles: vi.fn(async () => []),
}));
vi.mock('@/lib/kms-data', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/kms-data')>()),
  fetchCryptoEngines: vi.fn(async () => []),
}));

function targetOf(tour: TourDefinition, stepId: string): string {
  const target = tour.steps.find(step => step.id === stepId)?.target;
  expect(target).toBeDefined();
  return resolveTourValue(target!, { caId: 'ca-1' });
}

describe('method steps of the guides', () => {
  it('finds the "New Key Pair" option of the CA creation page', () => {
    render(<MemoryRouter initialEntries={['/certificate-authorities/new']}><CreateCaHubPage /></MemoryRouter>);
    expect(document.querySelector(targetOf(createCaTour, 'choose-method'))).not.toBeNull();
  });

  it('finds the in-browser key option of the certificate issuance page', async () => {
    render(
      <MemoryRouter initialEntries={['/certificate-authorities/issue-certificate?caId=ca-1']}>
        <IssueCertificateFormClient />
      </MemoryRouter>,
    );
    await screen.findByText('Issue New Certificate');
    expect(document.querySelector(targetOf(issuanceTour, 'issue-method'))).not.toBeNull();
  });
});
