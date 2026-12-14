import type React from 'react';
import { Link } from 'react-router';
import { useModules } from '@/contexts/ModulesContext';

/**
 * The catch-all route. Built-in pages render without waiting for `/modules.json`; only a path that no
 * built-in page matches waits for it, because it may belong to a module that is not registered yet.
 */
export function UnmatchedRoute({ loader }: Readonly<{ loader: React.ReactNode }>) {
  const { status } = useModules();
  if (status === 'loading') return loader;

  return (
    <main className="p-6">
      <h1 className="text-lg font-semibold">Page not found</h1>
      <Link to="/" className="text-primary underline">Go to dashboard</Link>
    </main>
  );
}
