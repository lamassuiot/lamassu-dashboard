import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryRouter, useNavigate } from 'react-router';
import type { CrossSignedState } from '@/lib/submit-redirect-state';
import { TourProvider } from '../TourProvider';
import { TourOverlay } from '../TourOverlay';
import { crossSignCaTour } from './cross-sign-ca';

const form = '/certificate-authorities/cross-sign';
const details = '/certificate-authorities/details?caId=';

function Page() {
  const navigate = useNavigate();
  return <>
    <button onClick={() => navigate(details + 'other')}>Open another CA</button>
    <button onClick={() => navigate(details + 'cross', { state: { crossSigned: true, signerName: 'New Root', targetName: 'Old Root' } satisfies CrossSignedState })}>
      Cross-sign
    </button>
  </>;
}

function renderGuide(url: string, stepId: string) {
  sessionStorage.setItem('lamassu-active-tour', JSON.stringify({
    tourId: crossSignCaTour.id, stepIndex: crossSignCaTour.steps.findIndex(step => step.id === stepId), data: {},
  }));
  return render(
    <MemoryRouter initialEntries={[url]}>
      <TourProvider tours={[crossSignCaTour]}>
        <Page />
        <TourOverlay />
      </TourProvider>
    </MemoryRouter>,
  );
}

describe('Cross-sign guide', () => {
  afterEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  it('highlights the key idea of the introduction', async () => {
    renderGuide('/certificate-authorities', 'intro');
    const highlight = await screen.findByText('everything it already issued validates through either issuer');
    expect(highlight.tagName).toBe('MARK');
    expect(screen.queryByText(/==/)).not.toBeInTheDocument();
  });

  it('waits until both the signer and the target are picked', () => {
    const pair = crossSignCaTour.steps.find(step => step.id === 'pair')!;
    const region = document.createElement('div');
    region.dataset.tour = 'cross-sign-pair';
    region.dataset.selected = 'false';
    document.body.append(region);
    expect(pair.isComplete?.({})).toBe(false);
    region.dataset.selected = 'true';
    expect(pair.isComplete?.({})).toBe(true);
    region.remove();
  });

  it('pauses on another CA page and restarts the emptied form from the CA pair', async () => {
    renderGuide(form, 'submit');
    fireEvent.click(screen.getByText('Open another CA'));
    fireEvent.click(await screen.findByText('Resume'));
    expect(await screen.findByRole('dialog', { name: 'Choose signer and target' })).toBeInTheDocument();
  });

  it('finishes after a successful cross-sign and names both CAs', async () => {
    renderGuide(form, 'submit');
    await screen.findByRole('dialog', { name: 'Cross-sign' });
    fireEvent.click(screen.getByRole('button', { name: 'Cross-sign' }));
    expect(await screen.findByRole('dialog', { name: 'CA cross-signed' })).toBeInTheDocument();
    expect(screen.getByText(/New Root issued a certificate for Old Root/)).toBeInTheDocument();
  });
});
