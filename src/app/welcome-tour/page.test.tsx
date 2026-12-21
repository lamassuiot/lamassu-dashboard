import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryRouter, useLocation } from 'react-router';
import { TourProvider } from '@/components/tour/TourProvider';
import { TourOverlay } from '@/components/tour/TourOverlay';
import { TOURS } from '@/components/tour/tours';
import WelcomeTourPage from './page';

function Location() {
  return <output data-testid="location">{useLocation().pathname}</output>;
}

describe('Welcome Tour page', () => {
  afterEach(() => sessionStorage.clear());

  it('lists the modules and launches a selected tour', async () => {
    sessionStorage.clear();
    render(
      <MemoryRouter initialEntries={['/welcome-tour']}>
        <TourProvider tours={TOURS}>
          <WelcomeTourPage />
          <Location />
          <TourOverlay />
        </TourProvider>
      </MemoryRouter>,
    );
    expect(screen.getByText('Manage CA Certificates')).toBeInTheDocument();
    expect(screen.getByText('Registration Authorities')).toBeInTheDocument();
    expect(screen.getByText('Security and authorization')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Create an EST RA with bootstrap certificates/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Registration Authorities overview/ }));
    expect(await screen.findByRole('dialog', { name: 'Registration Authorities' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/registration-authorities');
  });

  it('omits unavailable tours and sections with no available tours', () => {
    render(
      <MemoryRouter>
        <TourProvider tours={TOURS.filter(tour => tour.id === 'home')}>
          <WelcomeTourPage />
        </TourProvider>
      </MemoryRouter>,
    );
    expect(screen.getByText('Dashboard overview')).toBeInTheDocument();
    expect(screen.queryByText('Registration Authorities')).not.toBeInTheDocument();
    expect(screen.queryByText('Create a CA and issue a certificate')).not.toBeInTheDocument();
  });

  it('marks the tours that were already completed', () => {
    localStorage.setItem('lamassu-tour-completed:home', 'true');
    render(
      <MemoryRouter initialEntries={['/welcome-tour']}>
        <TourProvider tours={TOURS}>
          <WelcomeTourPage />
        </TourProvider>
      </MemoryRouter>,
    );
    expect(screen.getByRole('button', { name: /Dashboard overview/ })).toHaveTextContent('Completed');
    expect(screen.getByRole('button', { name: /Create a CA and issue a certificate/ })).not.toHaveTextContent('Completed');
  });
});
