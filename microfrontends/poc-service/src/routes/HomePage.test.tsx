import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { ShellProvider, type ShellApi } from '@lamassuiot/mfe-sdk';
import { fakeShell } from '../test-fixtures';
import { HomePage } from './HomePage';

const renderPage = () =>
  render(
    <MemoryRouter>
      <ShellProvider value={fakeShell()}><HomePage /></ShellProvider>
    </MemoryRouter>,
  );

afterEach(() => vi.restoreAllMocks());

describe('HomePage', () => {
  it('calls the API once with the shell token and shows a value from the response', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ total: 7 }), { status: 200 }));
    renderPage();
    expect(await screen.findByText('7')).toBeInTheDocument();
    expect(screen.getByText('total')).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy).toHaveBeenCalledWith('https://api.test/ca/v1/stats', { headers: { Authorization: 'Bearer tok' } });
  });

  it('shows nested values as JSON instead of [object Object]', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ cas: { total: 2 } }), { status: 200 }));
    renderPage();
    expect(await screen.findByText('{"total":2}')).toBeInTheDocument();
  });

  it('shows an error message when the API answers 500', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 500 }));
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('HTTP 500');
  });

  it('links to the detail page under the module basePath', () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 200 }));
    renderPage();
    expect(screen.getByRole('link', { name: /detail/i })).toHaveAttribute('href', '/poc-service/detail');
  });

  it('does not refetch when the shell changes theme, but does when the API base URL changes', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify({ total: 7 }), { status: 200 }));
    const page = (shell: ShellApi) => <MemoryRouter><ShellProvider value={shell}><HomePage /></ShellProvider></MemoryRouter>;
    const { rerender } = render(page(fakeShell()));
    expect(await screen.findByText('7')).toBeInTheDocument();
    // The shell hands a new object whenever its theme or capabilities change.
    rerender(page(fakeShell({ theme: 'dark' })));
    rerender(page(fakeShell({ hasCapability: () => false })));
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    rerender(page(fakeShell({ apiBaseUrl: 'https://other.test' })));
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(2));
    expect(fetchSpy).toHaveBeenLastCalledWith('https://other.test/ca/v1/stats', { headers: { Authorization: 'Bearer tok' } });
  });

  it('recovers from a failed load with Retry', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('{}', { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ total: 7 }), { status: 200 }));
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('HTTP 401');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('7')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});
