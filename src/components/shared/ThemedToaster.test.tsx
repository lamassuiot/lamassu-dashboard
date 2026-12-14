import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sileo } from '@/lib/toast';
import { ThemedToaster } from './ThemedToaster';

describe('ThemedToaster', () => {
  afterEach(() => {
    sileo.clear();
    vi.restoreAllMocks();
  });

  it('copies the current title and description when the toast is clicked', async () => {
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    render(<ThemedToaster />);
    sileo.error({ title: 'Save failed', description: 'Please try again.' });

    fireEvent.click(await screen.findByText('Save failed'));
    expect(writeText).toHaveBeenCalledWith('Save failed: Please try again.');
  });

  it('copies a title-only toast and leaves action buttons independent', async () => {
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const action = vi.fn();
    render(<ThemedToaster />);
    sileo.action({ title: 'Rule removed', button: { title: 'Undo', onClick: action } });

    const title = await screen.findByText('Rule removed');
    fireEvent.click(title);
    expect(writeText).toHaveBeenCalledWith('Rule removed');
    fireEvent.click(screen.getByText('Undo'));
    expect(action).toHaveBeenCalledOnce();
    expect(writeText).toHaveBeenCalledOnce();
  });
});
