import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { useModules } from '@/contexts/ModulesContext';
import { UnmatchedRoute } from './UnmatchedRoute';

vi.mock('@/contexts/ModulesContext', () => ({ useModules: vi.fn() }));

const renderRoute = () =>
  render(
    <MemoryRouter>
      <UnmatchedRoute loader={<div role="status">loading</div>} />
    </MemoryRouter>,
  );

describe('UnmatchedRoute', () => {
  it('waits for the manifest, since the path may belong to a module that is not registered yet', () => {
    vi.mocked(useModules).mockReturnValue({ status: 'loading', modules: [] });
    renderRoute();
    expect(screen.getByRole('status')).toHaveTextContent('loading');
    expect(screen.queryByText('Page not found')).not.toBeInTheDocument();
  });

  it('shows "Page not found" with a link home once the manifest is loaded', () => {
    vi.mocked(useModules).mockReturnValue({ status: 'ready', modules: [] });
    renderRoute();
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to dashboard' })).toHaveAttribute('href', '/');
  });
});
