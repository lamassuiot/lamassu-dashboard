import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { apiFetch } from '@/lib/api-client';
import { IdentifierDisplayProvider } from '@/contexts/IdentifierDisplayContext';
import { SystemInfoDialog } from './SystemInfoDialog';

vi.mock('@/lib/api-client', () => ({ apiFetch: vi.fn() }));

const versionInfo = {
  appName: 'Dashboard', version: '1.2.3', buildNumber: '42',
  buildTime: '2026-01-01T12:00:00Z', branch: 'main', commit: 'abcdef123456',
  shortCommit: 'abcdef1', isDirty: false,
};

describe('SystemInfoDialog', () => {
  it('shows version details and checks and refreshes backend services in a single view', async () => {
    vi.mocked(apiFetch).mockResolvedValue({
      ok: true,
      json: async () => ({ health: true, version: '2.0', build: '12345678', build_time: '2020-01-01T00:00:00Z' }),
    } as Response);
    render(<IdentifierDisplayProvider><SystemInfoDialog isOpen onOpenChange={vi.fn()} versionInfo={versionInfo} /></IdentifierDisplayProvider>);

    expect(screen.getByText('Branch')).toBeInTheDocument();
    expect(screen.getByText('main')).toBeInTheDocument();
    expect(within(screen.getByText('Build Time').parentElement!).getByText(/ago|in /)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Backend Services' })).toBeInTheDocument();
    expect(await screen.findByText('7 / 7 operational')).toBeInTheDocument();
    expect(screen.getByText('KMS Service')).toBeInTheDocument();
    expect(screen.getAllByText(/years? ago/)).toHaveLength(7);
    expect(apiFetch).toHaveBeenCalledTimes(7);

    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(apiFetch).toHaveBeenCalledTimes(14));
    expect(await screen.findByText('7 / 7 operational')).toBeInTheDocument();
  });

  it('copies a version summary for bug reports', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(navigator.clipboard, 'writeText').mockImplementation(writeText);
    render(<IdentifierDisplayProvider><SystemInfoDialog isOpen onOpenChange={vi.fn()} versionInfo={versionInfo} /></IdentifierDisplayProvider>);

    fireEvent.click(screen.getByRole('button', { name: 'Copy details' }));

    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('Dashboard 1.2.3'));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('Commit: abcdef123456'));
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument();
  });

  it('updates each service as its request finishes while the others show skeletons', async () => {
    let resolveFirst!: (response: Response) => void;
    const first = new Promise<Response>(resolve => { resolveFirst = resolve; });
    vi.mocked(apiFetch).mockReset()
      .mockReturnValueOnce(first)
      .mockImplementation(() => new Promise<Response>(() => {}));
    render(<IdentifierDisplayProvider><SystemInfoDialog isOpen onOpenChange={vi.fn()} versionInfo={versionInfo} /></IdentifierDisplayProvider>);

    const kmsRow = (await screen.findByText('KMS Service')).parentElement!.parentElement!;
    const caRow = screen.getByText('CA Service').parentElement!.parentElement!;
    expect(kmsRow.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(4);
    expect(caRow.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(4);

    await act(async () => resolveFirst({
      ok: true,
      json: async () => ({ health: true, version: '2.0', build: '12345678' }),
    } as Response));
    expect(within(kmsRow).getByText('2.0')).toBeInTheDocument();
    expect(kmsRow.querySelector('[data-slot="skeleton"]')).toBeNull();
    expect(caRow.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(4);
  });
});
