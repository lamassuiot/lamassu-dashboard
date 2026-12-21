import { describe, it, expect } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import ASN1DecoderComponent from './ASN1DecoderComponent';

// Uses the real useASN1Decoder: its decode() reports bad input as a "Parse Error: ..." structure instead of rejecting.
describe('ASN1DecoderComponent with the real decoder', () => {
  it('stays on Input and shows the parse error for garbage input', async () => {
    render(
      <MemoryRouter>
        <ASN1DecoderComponent />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByPlaceholderText(/BEGIN CERTIFICATE/), { target: { value: 'hello world garbage' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^decode$/i }));
    });

    expect(await screen.findByRole('alert', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /input/i, selected: true })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /decoded/i })).toBeDisabled();
  });
});
