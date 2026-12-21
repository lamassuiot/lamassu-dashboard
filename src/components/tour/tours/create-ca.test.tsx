import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryRouter, useLocation, useNavigate } from 'react-router';
import { TourProvider } from '../TourProvider';
import { TourOverlay } from '../TourOverlay';
import { createCaTour } from './create-ca';

const list = '/certificate-authorities';
const issue = list + '/issue-certificate?caId=';

function Controls() {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  return <>
    <output data-testid="url">{pathname + search}</output>
    <button onClick={() => navigate(list, { state: { caCreated: true, createdCaId: 'new', createdCaName: 'Factory' } })}>Save CA</button>
    <button onClick={() => navigate(issue + 'old')}>Other CA</button>
    <button onClick={() => navigate(issue + 'new')}>New CA</button>
    <button data-method-option="generate">Generate</button>
  </>;
}

function renderGuide(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <TourProvider tours={[createCaTour]}>
        <Controls />
        <TourOverlay />
      </TourProvider>
    </MemoryRouter>,
  );
}

function restoreStep(id: string) {
  const stepIndex = createCaTour.steps.findIndex(step => step.id === id);
  sessionStorage.setItem('lamassu-active-tour', JSON.stringify({
    tourId: createCaTour.id, stepIndex, data: { caId: 'new' },
  }));
}

describe('CA setup guide', () => {
  afterEach(() => sessionStorage.clear());

  it('only follows the created CA into issuance and keeps its URL when another CA is opened', async () => {
    restoreStep('submit');
    renderGuide(list + '/new/generate');
    fireEvent.click(screen.getByText('Save CA'));
    expect(await screen.findByText(/Factory is ready/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled();

    fireEvent.click(screen.getByText('Other CA'));
    fireEvent.click(await screen.findByText('Resume'));
    expect(await screen.findByText('CA created')).toBeInTheDocument();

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

  it('restores the method chooser when reloading an unfinished issuance form', async () => {
    restoreStep('issue-method');
    const page = renderGuide(issue + 'new');
    fireEvent.click(screen.getByText('Generate'));
    await screen.findByText('Certificate subject');
    page.unmount();

    renderGuide(issue + 'new');
    expect(await screen.findByText('Generate the key in your browser')).toBeInTheDocument();
  });

  it('does not restore the transient download step when the result is gone', () => {
    restoreStep('cert-issued');
    const page = renderGuide(issue + 'new');
    expect(screen.getByText('Certificate issued')).toBeInTheDocument();
    page.unmount();
    renderGuide(issue + 'new');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it.each(['submit', 'cert-submit'])('allows form corrections at %s', id => {
    expect(createCaTour.steps.find(step => step.id === id)?.allowPageInteraction).toBe(true);
  });
});
