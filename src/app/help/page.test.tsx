import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryRouter, useLocation } from 'react-router';
import { TourProvider } from '@/components/tour/TourProvider';
import { TourOverlay } from '@/components/tour/TourOverlay';
import { TOURS } from '@/components/tour/tours';
import WalkthroughsPage from './page';

function Location() {
  return <output data-testid="location">{useLocation().pathname}</output>;
}

describe('Walkthroughs page', () => {
  afterEach(() => sessionStorage.clear());

  it('lists the modules and launches a selected tour', async () => {
    sessionStorage.clear();
    render(
      <MemoryRouter initialEntries={['/help']}>
        <TourProvider tours={TOURS}>
          <WalkthroughsPage />
          <Location />
          <TourOverlay />
        </TourProvider>
      </MemoryRouter>,
    );
    expect(screen.getByText('Manage CA Certificates')).toBeInTheDocument();
    expect(screen.getByText('Registration Authorities')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Issue a certificate/ })).toBeInTheDocument();
    expect(screen.queryByText('Security and authorization')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Create an EST RA with bootstrap certificates/ })).toBeInTheDocument();
    expect(screen.queryByText('Registration Authorities overview')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Cross-sign a CA/ }));
    expect(await screen.findByRole('dialog', { name: 'Cross-sign a CA' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/certificate-authorities');
  });

  it('omits unavailable tours and sections with no available tours', () => {
    render(
      <MemoryRouter>
        <TourProvider tours={TOURS.filter(tour => tour.id === 'home')}>
          <WalkthroughsPage />
        </TourProvider>
      </MemoryRouter>,
    );
    expect(screen.getByText('Dashboard overview')).toBeInTheDocument();
    expect(screen.queryByText('Registration Authorities')).not.toBeInTheDocument();
    expect(screen.queryByText('Create a CA')).not.toBeInTheDocument();
  });

  it('marks the tours that were already completed', () => {
    localStorage.setItem('lamassu-tour-completed:home', 'true');
    render(
      <MemoryRouter initialEntries={['/help']}>
        <TourProvider tours={TOURS}>
          <WalkthroughsPage />
        </TourProvider>
      </MemoryRouter>,
    );
    expect(screen.getByRole('button', { name: /Dashboard overview/ })).toHaveTextContent('Completed');
    expect(screen.getByRole('button', { name: /Create a CA/ })).not.toHaveTextContent('Completed');
  });

  it('resets the progress of every tour', () => {
    localStorage.setItem('lamassu-tour-completed:home', 'true');
    localStorage.setItem('lamassu-tour-completed:cross-sign-ca', 'skipped');
    localStorage.setItem('unrelated-setting', 'kept');
    render(
      <MemoryRouter initialEntries={['/help']}>
        <TourProvider tours={TOURS}>
          <WalkthroughsPage />
        </TourProvider>
      </MemoryRouter>,
    );
    expect(screen.getByRole('button', { name: /Dashboard overview/ })).toHaveTextContent('Completed');
    expect(screen.getByText(/^1 of \d+ completed$/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reset progress' }));
    expect(screen.getByText(/^0 of \d+ completed$/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Dashboard overview/ })).not.toHaveTextContent('Completed');
    expect(localStorage.getItem('lamassu-tour-completed:home')).toBeNull();
    expect(localStorage.getItem('lamassu-tour-completed:cross-sign-ca')).toBeNull();
    expect(localStorage.getItem('unrelated-setting')).toBe('kept');
    localStorage.removeItem('unrelated-setting');
  });
});
