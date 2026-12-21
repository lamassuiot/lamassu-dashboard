import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { SecretValue } from './SecretValue';

describe('SecretValue', () => {
  it('masks the value until revealed, then hides it again', () => {
    render(<SecretValue label="Shared secret" value="c2VjcmV0" />);

    expect(screen.getByTestId('secret-value')).not.toHaveTextContent('c2VjcmV0');

    fireEvent.click(screen.getByRole('button', { name: 'Reveal Shared secret' }));
    expect(screen.getByTestId('secret-value')).toHaveTextContent('c2VjcmV0');

    fireEvent.click(screen.getByRole('button', { name: 'Hide Shared secret' }));
    expect(screen.getByTestId('secret-value')).not.toHaveTextContent('c2VjcmV0');
  });

  it('copies the real value while masked', () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<SecretValue label="Shared secret" value="c2VjcmV0" />);

    fireEvent.click(screen.getByRole('button', { name: 'Copy Shared secret' }));

    expect(writeText).toHaveBeenCalledWith('c2VjcmV0');
  });

  it('masks again when the value changes', () => {
    const { rerender } = render(<SecretValue label="Shared secret" value="one" />);
    fireEvent.click(screen.getByRole('button', { name: 'Reveal Shared secret' }));
    expect(screen.getByTestId('secret-value')).toHaveTextContent('one');

    rerender(<SecretValue label="Shared secret" value="two" />);

    expect(screen.getByTestId('secret-value')).not.toHaveTextContent('two');
  });
});
