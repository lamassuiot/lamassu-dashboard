import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRef } from 'react';
import { MemoryRouter } from 'react-router';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import * as ui from './index';
import {
  Alert,
  Badge,
  BreadcrumbPage,
  Button,
  DetailInfoRow,
  DetailInfoRows,
  Input,
  LoadingBar,
  Skeleton,
  cn,
} from './index';

/**
 * `@lamassuiot/ui` is a versioned contract with deployed modules (see README, "Compatibility"): a
 * behaviour change here reaches every module on the next shell deploy. These tests pin what modules
 * rely on, so a break fails CI instead of a release.
 */

describe('exports', () => {
  const contract: string[] = JSON.parse(
    readFileSync(resolve(import.meta.dirname, '../exports.contract.json'), 'utf8'),
  );

  it('removes or renames nothing a module may import (that needs a new major version)', () => {
    expect(contract.filter((name) => !(name in ui))).toEqual([]);
  });

  it('lists every export in exports.contract.json, so API additions are deliberate (new minor version)', () => {
    expect(Object.keys(ui).filter((name) => !contract.includes(name)).sort()).toEqual([]);
  });
});

describe('cn', () => {
  it('joins truthy classes and lets the later Tailwind class win', () => {
    expect(cn('a', false, undefined, 'b')).toBe('a b');
    expect(cn('p-2', 'p-4')).toBe('p-4');
  });
});

describe('Button', () => {
  it('renders a button with the default variant and size, exposed as data attributes', () => {
    render(<Button>Save</Button>);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toHaveAttribute('data-slot', 'button');
    expect(button).toHaveAttribute('data-variant', 'default');
    expect(button).toHaveAttribute('data-size', 'default');
    expect(button).toHaveClass('bg-primary', 'text-primary-foreground');
  });

  it('applies the requested variant and size and appends the caller className', () => {
    render(<Button variant="destructive" size="sm" className="mfe:ml-2">Delete</Button>);
    const button = screen.getByRole('button', { name: 'Delete' });
    expect(button).toHaveAttribute('data-variant', 'destructive');
    expect(button).toHaveAttribute('data-size', 'sm');
    expect(button).toHaveClass('text-destructive', 'h-7', 'mfe:ml-2');
  });

  it('forwards props, handlers and the ref to the button element', () => {
    const onClick = vi.fn();
    const ref = createRef<HTMLButtonElement>();
    render(<Button ref={ref} type="submit" onClick={onClick}>Go</Button>);
    fireEvent.click(screen.getByRole('button', { name: 'Go' }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(ref.current).toBe(screen.getByRole('button', { name: 'Go' }));
    expect(ref.current).toHaveAttribute('type', 'submit');
  });

  it('does not fire click handlers while disabled', () => {
    const onClick = vi.fn();
    render(<Button disabled onClick={onClick}>Off</Button>);
    fireEvent.click(screen.getByRole('button', { name: 'Off' }));
    expect(onClick).not.toHaveBeenCalled();
  });

  it('renders its child element instead of a button with asChild', () => {
    render(<Button asChild><a href="/x">Link</a></Button>);
    const link = screen.getByRole('link', { name: 'Link' });
    expect(link).toHaveAttribute('data-slot', 'button');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('Badge', () => {
  it('defaults to the default variant and size', () => {
    render(<Badge>New</Badge>);
    const badge = screen.getByText('New');
    expect(badge).toHaveAttribute('data-slot', 'badge');
    expect(badge).toHaveAttribute('data-variant', 'default');
    expect(badge).toHaveClass('h-6', 'text-primary');
  });

  it.each([
    ['success', 'text-emerald-700'],
    ['warning', 'text-amber-700'],
    ['destructive', 'text-destructive'],
    ['info', 'text-sky-700'],
    ['muted', 'text-muted-foreground'],
    ['secondary', 'text-muted-foreground'],
  ] as const)('keeps the %s variant', (variant, colour) => {
    render(<Badge variant={variant}>x</Badge>);
    expect(screen.getByText('x')).toHaveAttribute('data-variant', variant);
    expect(screen.getByText('x')).toHaveClass(colour);
  });

  it('uses the compact geometry for the xs size', () => {
    render(<Badge size="xs">tiny</Badge>);
    expect(screen.getByText('tiny')).toHaveClass('h-4', 'text-[10px]');
  });
});

describe('Alert', () => {
  it('is an alert landmark with the muted default variant', () => {
    render(<Alert>Heads up</Alert>);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveAttribute('data-slot', 'alert');
    expect(alert).toHaveClass('bg-muted', 'text-muted-foreground');
    expect(alert).toHaveTextContent('Heads up');
  });

  it('applies the destructive variant and forwards props', () => {
    render(<Alert variant="destructive" id="a1">Failed</Alert>);
    expect(screen.getByRole('alert')).toHaveClass('text-destructive');
    expect(screen.getByRole('alert')).toHaveAttribute('id', 'a1');
  });

  it('toggles its expandable content from a button', () => {
    render(<Alert expandable defaultExpanded={false}>Summary</Alert>);
    expect(screen.getByRole('alert')).toHaveAttribute('data-expanded', 'false');
    fireEvent.click(screen.getByRole('button', { name: 'Summary' }));
    expect(screen.getByRole('alert')).toHaveAttribute('data-expanded', 'true');
  });
});

describe('Input', () => {
  it('renders a text input that forwards its props', () => {
    render(<Input type="email" placeholder="you@example.com" aria-invalid disabled className="mfe:w-40" />);
    const input = screen.getByPlaceholderText('you@example.com');
    expect(input).toHaveAttribute('data-slot', 'input');
    expect(input).toHaveAttribute('type', 'email');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toBeDisabled();
    expect(input).toHaveClass('mfe:w-40');
  });
});

describe('Skeleton', () => {
  it('renders the pulsing placeholder and merges className', () => {
    const { container } = render(<Skeleton className="h-4 w-10" />);
    expect(container.firstChild).toHaveAttribute('data-slot', 'skeleton');
    expect(container.firstChild).toHaveClass('animate-pulse', 'h-4', 'w-10');
  });
});

describe('LoadingBar', () => {
  it('renders the indeterminate bar that uses the theme animation', () => {
    const { container } = render(<LoadingBar className="w-32" />);
    expect(container.firstChild).toHaveClass('w-32');
    expect(container.querySelector('.animate-loader-indeterminate')).toBeInTheDocument();
  });
});

describe('BreadcrumbPage', () => {
  const renderPage = (props: Partial<React.ComponentProps<typeof BreadcrumbPage>> = {}) =>
    render(
      <MemoryRouter>
        <BreadcrumbPage items={[{ label: 'Home', href: '/' }, { label: 'Devices' }]} {...props}>
          <p>content</p>
        </BreadcrumbPage>
      </MemoryRouter>,
    );

  it('renders a breadcrumb nav that breaks out of the layout padding, then the children', () => {
    renderPage();
    const nav = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(nav).toHaveClass('-mx-4', 'md:-mx-6', '-mt-4', 'md:-mt-6');
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(screen.getByText('Devices')).toBeInTheDocument();
    expect(screen.getByText('content')).toBeInTheDocument();
  });

  it('shows the actions only when given and passes className to the wrapper', () => {
    const { unmount } = renderPage();
    expect(screen.queryByRole('button', { name: 'Create' })).not.toBeInTheDocument();
    unmount();
    const rendered = renderPage({ actions: <button type="button">Create</button>, className: 'space-y-5' });
    expect(screen.getByRole('button', { name: 'Create' })).toBeInTheDocument();
    expect(rendered.container.firstChild).toHaveClass('w-full', 'space-y-5');
  });
});

describe('DetailInfoRows', () => {
  it('renders each row as a label and its value, with an optional action', () => {
    render(
      <DetailInfoRows className="mfe:mt-2">
        <DetailInfoRow label="Status" value={<Badge variant="success">OK</Badge>} action={<button type="button">Edit</button>} />
        <DetailInfoRow label="Serial" value="00:11" />
      </DetailInfoRows>,
    );
    expect(screen.getByText('Status')).toBeInTheDocument();
    expect(screen.getByText('OK')).toHaveAttribute('data-variant', 'success');
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    expect(screen.getByText('Serial')).toBeInTheDocument();
    expect(screen.getByText('00:11')).toBeInTheDocument();
  });
});
