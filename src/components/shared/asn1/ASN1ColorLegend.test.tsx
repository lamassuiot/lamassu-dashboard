import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ASN1ColorLegend } from './ASN1ColorLegend';

describe('ASN1ColorLegend', () => {
  it('opens and toggles advanced mode', () => {
    const onChange = vi.fn();
    render(<ASN1ColorLegend advancedMode={false} onAdvancedModeChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: /legend/i }));
    expect(screen.getByText(/structural types/i)).toBeInTheDocument();
    expect(screen.queryByText(/bit decomposition/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('switch', { name: /advanced/i }));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('shows bit decomposition when advanced', () => {
    render(<ASN1ColorLegend advancedMode onAdvancedModeChange={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /legend/i }));
    expect(screen.getByText(/bit decomposition/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Class: Universal/).length).toBeGreaterThan(0);
  });
});
