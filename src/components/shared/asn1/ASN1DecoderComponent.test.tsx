import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import ASN1DecoderComponent from './ASN1DecoderComponent';

const hook = vi.hoisted(() => ({ state: {} as Record<string, any> }));
vi.mock('./useASN1Decoder', () => ({ useASN1Decoder: () => hook.state }));

// SEQUENCE { INTEGER 5 } and SEQUENCE { OBJECT IDENTIFIER 1.2.3.4 }
const INT_DER = new Uint8Array([0x30, 0x03, 0x02, 0x01, 0x05]);
const OID_DER = new Uint8Array([0x30, 0x05, 0x06, 0x03, 0x2a, 0x03, 0x04]);

/** Decode mock that publishes `bytes` through the mocked hook before resolving, like the real hook's state update. */
const decodingTo = (...results: (Uint8Array | null)[]) => {
  let call = 0;
  return vi.fn(async () => {
    const bytes = results[Math.min(call++, results.length - 1)];
    if (bytes) hook.state.bytes = bytes;
    return bytes;
  });
};

const renderWith = (overrides: Record<string, unknown> = {}) => {
  hook.state = {
    isLoading: false,
    error: '',
    bytes: null,
    wantHex: true,
    wantDef: true,
    setWantHex: vi.fn(),
    setWantDef: vi.fn(),
    decodeText: vi.fn(),
    decodeFile: vi.fn(),
    ...overrides,
  };
  return render(
    <MemoryRouter>
      <ASN1DecoderComponent />
    </MemoryRouter>,
  );
};

const typeAndDecode = async (value: string) => {
  fireEvent.change(screen.getByPlaceholderText(/BEGIN CERTIFICATE/), { target: { value } });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /^decode$/i }));
  });
};

describe('ASN1DecoderComponent', () => {
  beforeEach(() => {
    hook.state = {};
  });

  it('renders the v4 page header and breadcrumbs', () => {
    renderWith();
    expect(screen.getByRole('heading', { name: 'ASN.1 Decoder' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
  });

  it('disables the Decoded tab until there is a result', () => {
    renderWith();
    expect(screen.getByRole('tab', { name: /decoded/i })).toBeDisabled();
    expect(screen.getByRole('tab', { name: /input/i, selected: true })).toBeInTheDocument();
  });

  it('switches to Decoded after a successful decode', async () => {
    renderWith({ decodeText: decodingTo(INT_DER) });
    await typeAndDecode('3003020105');
    expect(await screen.findByRole('tab', { name: /decoded/i, selected: true })).toBeInTheDocument();
    expect(screen.getByText('Structure')).toBeInTheDocument();
    expect(screen.getByText('Hex dump')).toBeInTheDocument();
    expect(screen.getByText('MAMCAQU=')).toBeInTheDocument();
  });

  it('switches to Decoded after decoding a file', async () => {
    const decodeFile = decodingTo(INT_DER);
    const { container } = renderWith({ decodeFile });
    const file = new File(['3003020105'], 'a.der');
    await act(async () => {
      fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [file] } });
    });
    expect(decodeFile).toHaveBeenCalledWith(file);
    expect(await screen.findByRole('tab', { name: /decoded/i, selected: true })).toBeInTheDocument();
  });

  it('stays on Input and shows the error when decoding fails', async () => {
    const decodeText = decodingTo(null);
    renderWith({ decodeText, error: 'bad' });
    await typeAndDecode('zz');
    await waitFor(() => expect(decodeText).toHaveBeenCalled());
    expect(screen.getByRole('tab', { name: /input/i, selected: true })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('bad');
  });

  it('hides the hex dump when it is disabled in the options', async () => {
    renderWith({ wantHex: false, decodeText: decodingTo(INT_DER) });
    await typeAndDecode('3003020105');
    await screen.findByRole('tab', { name: /decoded/i, selected: true });
    expect(screen.queryByText('Hex dump')).not.toBeInTheDocument();
  });

  it('re-decoding from Input returns to Decoded with the new structure', async () => {
    renderWith({ decodeText: decodingTo(INT_DER, OID_DER) });
    await typeAndDecode('3003020105');
    await screen.findByRole('tab', { name: /decoded/i, selected: true });

    fireEvent.mouseDown(screen.getByRole('tab', { name: /input/i }));
    expect(screen.getByRole('tab', { name: /input/i, selected: true })).toBeInTheDocument();

    await typeAndDecode('300506032A0304');
    expect(await screen.findByRole('tab', { name: /decoded/i, selected: true })).toBeInTheDocument();
    expect(screen.getByText('1.2.3.4')).toBeInTheDocument();
  });
});
