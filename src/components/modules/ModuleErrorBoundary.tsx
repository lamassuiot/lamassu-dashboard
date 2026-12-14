'use client';

import React from 'react';
import { Link } from 'react-router';
import { TriangleAlert } from 'lucide-react';
import type { ModuleDescriptor } from '@lamassuiot/mfe-sdk';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { emitModuleEvent } from '@/lib/modules/events';

/** A module failure stays inside the content area, with actions suited to the failure. */
export function ModuleErrorPanel({ moduleName, message, onRetry }: Readonly<{ moduleName: string; message: string; onRetry?: () => void }>) {
  return (
    <Alert variant="destructive" role="alert">
      <TriangleAlert />
      <AlertTitle>Module &quot;{moduleName}&quot; is unavailable</AlertTitle>
      <AlertDescription>
        <p>{message}</p>
        <div className="mt-3 flex flex-wrap gap-3">
          {onRetry && <Button type="button" variant="outline" size="sm" onClick={onRetry}>Retry</Button>}
          <Button asChild variant="outline" size="sm"><Link to="/">Go to dashboard</Link></Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}

interface Props {
  module: ModuleDescriptor;
  resetKey: string;
  onRetry: () => void;
  children: React.ReactNode;
}

interface State { error: boolean }

export class ModuleErrorBoundary extends React.Component<Props, State> {
  state: State = { error: false };

  static getDerivedStateFromError(): State {
    return { error: true };
  }

  componentDidCatch() {
    emitModuleEvent({ type: 'module.render_failed', severity: 'error', reason: 'render_failed' }, this.props.module);
  }

  componentDidUpdate(prev: Props) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: false });
  }

  render() {
    if (this.state.error) {
      return (
        <ModuleErrorPanel
          moduleName={this.props.module.nav.label}
          message="This module encountered an error. Try again or return to the dashboard."
          onRetry={() => {
            this.setState({ error: false });
            this.props.onRetry();
          }}
        />
      );
    }
    return this.props.children;
  }
}
