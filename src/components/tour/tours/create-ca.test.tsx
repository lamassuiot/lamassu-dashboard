import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryRouter, useLocation, useNavigate } from 'react-router';
import type { CaCreatedState } from '@/lib/submit-redirect-state';
import { TourProvider } from '../TourProvider';
import { TourOverlay } from '../TourOverlay';
import type { TourDefinition } from '../types';
import { createCaTour } from './create-ca';
import { issuanceTour } from './issue-certificate';

const list = '/certificate-authorities';
const issue = list + '/issue-certificate?caId=';

function Controls() {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  return <>
    <output data-testid="url">{pathname + search}</output>
    <button onClick={() => navigate(list, { state: { caCreated: true, createdCaId: 'new', createdCaName: 'Factory' } satisfies CaCreatedState })}>Save CA</button>
    <button onClick={() => navigate(issue + 'old')}>Other CA</button>
    <button onClick={() => navigate(issue + 'new')}>New CA</button>
    <button data-method-option="generate">Generate</button>
  </>;
}

function renderGuide(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <TourProvider tours={[createCaTour, issuanceTour]}>
        <Controls />
        <TourOverlay />
      </TourProvider>
    </MemoryRouter>,
  );
}

function restoreStep(tour: TourDefinition, id: string, data: Record<string, string> = { caId: 'new' }) {
  const stepIndex = tour.steps.findIndex(step => step.id === id);
  sessionStorage.setItem('lamassu-active-tour', JSON.stringify({ tourId: tour.id, stepIndex, data }));
}

describe('CA creation guide', () => {
  afterEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  it('ends on the created CA and hands it over to the issuance guide', async () => {
    restoreStep(createCaTour, 'submit');
    renderGuide(list + '/new/generate');
    fireEvent.click(screen.getByText('Save CA'));
    expect(await screen.findByText(/Factory is ready/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Finish' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Issue a certificate/ }));
    expect(await screen.findByRole('dialog', { name: 'Issue a certificate' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    expect(await screen.findByText('Open the actions menu of Factory and choose Issue Certificate.')).toBeInTheDocument();
    expect(localStorage.getItem('lamassu-tour-completed:create-ca')).toBe('true');
  });

  it('accepts any key and validity the form accepts, not only the suggested ones', () => {
    const steps = new Map(createCaTour.steps.map(step => [step.id, step]));
    const container = document.createElement('div');
    container.innerHTML = '<span id="keySpec">3072</span><div data-tour="ca-expiration"><input value="10y" aria-invalid="false"></div>';
    document.body.append(container);
    expect(steps.get('key-spec')?.isComplete?.({})).toBe(true);
    expect(steps.get('expiration')?.isComplete?.({})).toBe(true);
    container.querySelector('input')?.setAttribute('aria-invalid', 'true');
    expect(steps.get('expiration')?.isComplete?.({})).toBe(false);
    container.remove();
  });

  it('allows form corrections when submitting', () => {
    expect(createCaTour.steps.find(step => step.id === 'submit')?.allowPageInteraction).toBe(true);
  });
});

describe('Certificate issuance guide', () => {
  afterEach(() => sessionStorage.clear());

  it('stays on the CA handed over by the creation guide and keeps its URL when another CA is opened', async () => {
    restoreStep(issuanceTour, 'choose-ca');
    renderGuide(list);
    fireEvent.click(screen.getByText('New CA'));
    await screen.findByText('Generate the key in your browser');
    fireEvent.click(screen.getByText('Generate'));
    await screen.findByText('Certificate subject');
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled();

    fireEvent.click(screen.getByText('Other CA'));
    fireEvent.click(await screen.findByText('Resume'));
    expect(await screen.findByText('Generate the key in your browser')).toBeInTheDocument();
    expect(screen.getByTestId('url').textContent).toBe(issue + 'new');
  });

  it('follows whichever CA the user picks when started on its own', async () => {
    restoreStep(issuanceTour, 'choose-ca', {});
    renderGuide(list);
    fireEvent.click(screen.getByText('Other CA'));
    expect(await screen.findByText(/signed by the CA you selected/)).toBeInTheDocument();
  });

  it('restores the method chooser when reloading an unfinished issuance form', async () => {
    restoreStep(issuanceTour, 'issue-method');
    const page = renderGuide(issue + 'new');
    fireEvent.click(screen.getByText('Generate'));
    await screen.findByText('Certificate subject');
    page.unmount();

    renderGuide(issue + 'new');
    expect(await screen.findByText('Generate the key in your browser')).toBeInTheDocument();
  });

  it('does not restore the transient download step when the result is gone', () => {
    restoreStep(issuanceTour, 'cert-issued');
    const page = renderGuide(issue + 'new');
    expect(screen.getByText('Certificate issued')).toBeInTheDocument();
    page.unmount();
    renderGuide(issue + 'new');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('allows form corrections when submitting', () => {
    expect(issuanceTour.steps.find(step => step.id === 'cert-submit')?.allowPageInteraction).toBe(true);
  });
});
