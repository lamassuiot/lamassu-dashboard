import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router';
import { SDK_CONTRACT_VERSION, type ModuleDefinition, type ModuleDescriptor, type ShellApi } from '@lamassuiot/mfe-sdk';
import { loadModuleDefinition } from '@/lib/modules/federation';
import { renderModuleRoutes } from './module-routes';
import { MODULE_LOAD_TIMEOUT_MS } from './RemoteModuleHost';

vi.mock('@/lib/modules/federation', () => ({ loadModuleDefinition: vi.fn() }));
vi.mock('@/hooks/useShellApi', () => ({
  useShellApi: (basePath: string): ShellApi => ({
    getAccessToken: () => 'tok',
    apiBaseUrl: 'https://api.test',
    publicApiUrl: 'https://api.test',
    hasCapability: () => true,
    basePath,
    theme: 'light',
    notify: { success: () => undefined, error: () => undefined },
  }),
}));

const poc: ModuleDescriptor = {
  name: 'poc_service',
  entry: '/ui/modules/poc-service/remoteEntry.js',
  basePath: '/poc-service',
  nav: { group: 'ENTERPRISE', label: 'PoC Service' },
};
const definition = (over: Partial<ModuleDefinition> = {}): ModuleDefinition => ({
  contractVersion: SDK_CONTRACT_VERSION,
  Root: ({ shell }) => <div>root:{shell.basePath}</div>,
  ...over,
});
const renderHost = (initial = '/poc-service') =>
  render(
    <MemoryRouter initialEntries={[initial]}>
      <nav>sidebar</nav>
      <Link to="/poc-service/other">go</Link>
      <Routes>{renderModuleRoutes([poc])}</Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.mocked(loadModuleDefinition).mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('RemoteModuleHost', () => {
  it('renders the module Root with the shell api for its basePath', async () => {
    vi.mocked(loadModuleDefinition).mockResolvedValue(definition());
    renderHost('/poc-service/deep/link');
    expect(await screen.findByText('root:/poc-service')).toBeInTheDocument();
    expect(loadModuleDefinition).toHaveBeenCalledWith('poc_service');
  });

  it('announces the loading state to assistive technology', async () => {
    vi.mocked(loadModuleDefinition).mockReturnValue(new Promise(() => undefined));
    renderHost();
    expect(screen.getByRole('status', { name: 'Loading PoC Service' })).toBeInTheDocument();
  });

  it('shows an error with the module name and a working Retry when loading fails', async () => {
    vi.mocked(loadModuleDefinition).mockRejectedValueOnce(new Error('network down?token=SECRET_TOKEN')).mockResolvedValueOnce(definition());
    renderHost();
    expect(await screen.findByRole('alert')).toHaveTextContent('PoC Service');
    expect(screen.getByText(/could not be loaded/i)).toBeInTheDocument();
    expect(screen.queryByText(/network down/)).not.toBeInTheDocument();
    expect(console.error).toHaveBeenCalledWith('[microfrontend]', expect.objectContaining({ type: 'module.load_failed', moduleName: 'poc_service' }));
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain('SECRET_TOKEN');
    expect(screen.getByRole('link', { name: /go to dashboard/i })).toHaveAttribute('href', '/');
    expect(screen.getByText('sidebar')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(await screen.findByText('root:/poc-service')).toBeInTheDocument();
    expect(loadModuleDefinition).toHaveBeenCalledTimes(2);
  });

  it('gives up on a stalled load after the timeout and offers a working Retry', async () => {
    vi.useFakeTimers();
    try {
      vi.mocked(loadModuleDefinition).mockReturnValueOnce(new Promise(() => undefined)).mockResolvedValueOnce(definition());
      renderHost();
      await act(() => vi.advanceTimersByTimeAsync(MODULE_LOAD_TIMEOUT_MS - 1));
      expect(screen.getByText(/loading poc service/i)).toBeInTheDocument();
      await act(() => vi.advanceTimersByTimeAsync(1));
      expect(screen.getByRole('alert')).toHaveTextContent(/taking too long/i);
      expect(console.error).toHaveBeenCalledWith('[microfrontend]', expect.objectContaining({ type: 'module.load_failed', reason: 'timeout', moduleName: 'poc_service' }));
    } finally {
      vi.useRealTimers();
    }
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(await screen.findByText('root:/poc-service')).toBeInTheDocument();
  });

  it('refuses a module built for another contract version without rendering it', async () => {
    const Root = vi.fn(() => <div>should not render</div>);
    vi.mocked(loadModuleDefinition).mockResolvedValue(definition({ contractVersion: 99, Root }));
    renderHost();
    expect(await screen.findByText(/incompatible/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /retry/i })).not.toBeInTheDocument();
    expect(console.error).toHaveBeenCalledWith('[microfrontend]', expect.objectContaining({ type: 'module.incompatible', actualContractVersion: 99, expectedContractVersion: SDK_CONTRACT_VERSION }));
    expect(Root).not.toHaveBeenCalled();
  });

  it('contains a render error in the module, keeps the sidebar, and clears it after navigating', async () => {
    let shouldThrow = true;
    const Root = () => {
      if (shouldThrow) throw new Error('kaboom');
      return <div>recovered</div>;
    };
    vi.mocked(loadModuleDefinition).mockResolvedValue(definition({ Root }));
    renderHost();
    expect(await screen.findByText(/encountered an error/i)).toBeInTheDocument();
    expect(console.error).toHaveBeenCalledWith('[microfrontend]', expect.objectContaining({ type: 'module.render_failed', moduleName: 'poc_service' }));
    expect(screen.getByText('sidebar')).toBeInTheDocument();
    shouldThrow = false;
    fireEvent.click(screen.getByText('go'));
    expect(await screen.findByText('recovered')).toBeInTheDocument();
    expect(screen.queryByText(/encountered an error/i)).not.toBeInTheDocument();
  });
});

describe('renderModuleRoutes with two modules', () => {
  it('never renders module A with the shell api of module B when navigating A → B', async () => {
    const renders: string[] = [];
    const a: ModuleDescriptor = { ...poc, name: 'mod_a', basePath: '/a', nav: { group: 'X', label: 'A' } };
    const b: ModuleDescriptor = { ...poc, name: 'mod_b', basePath: '/b', nav: { group: 'X', label: 'B' } };
    vi.mocked(loadModuleDefinition).mockImplementation(async (name) =>
      definition({
        Root: ({ shell }) => {
          renders.push(`${name}:${shell.basePath}`);
          return <div>root-{name}</div>;
        },
      }),
    );
    render(
      <MemoryRouter initialEntries={['/a']}>
        <Link to="/b">to-b</Link>
        <Routes>{renderModuleRoutes([a, b])}</Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByText('root-mod_a')).toBeInTheDocument();
    fireEvent.click(screen.getByText('to-b'));
    expect(await screen.findByText('root-mod_b')).toBeInTheDocument();
    expect(renders).not.toContain('mod_a:/b');
  });
});

describe('renderModuleRoutes without a matching route', () => {
  it('does not render for an unrelated path', () => {
    vi.mocked(loadModuleDefinition).mockResolvedValue(definition());
    render(
      <MemoryRouter initialEntries={['/other']}>
        <Routes>
          {renderModuleRoutes([poc])}
          <Route path="*" element={<div>not found</div>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('not found')).toBeInTheDocument();
    expect(loadModuleDefinition).not.toHaveBeenCalled();
  });
});
