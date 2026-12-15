import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ASN1InputTab, type ASN1InputTabProps } from './ASN1InputTab';

const baseProps = (overrides: Partial<ASN1InputTabProps> = {}): ASN1InputTabProps => ({
  value: '',
  onValueChange: vi.fn(),
  onDecodeText: vi.fn(),
  onDecodeFile: vi.fn(),
  isLoading: false,
  error: '',
  wantHex: true,
  onWantHexChange: vi.fn(),
  wantDef: true,
  onWantDefChange: vi.fn(),
  ...overrides,
});

const textarea = () => screen.getByPlaceholderText(/BEGIN CERTIFICATE/);

describe('ASN1InputTab', () => {
  it('disables Decode for whitespace-only input', () => {
    render(<ASN1InputTab {...baseProps({ value: '   ' })} />);
    expect(screen.getByRole('button', { name: /^decode$/i })).toBeDisabled();
  });

  it('calls onDecodeText', () => {
    const props = baseProps({ value: '3000' });
    render(<ASN1InputTab {...props} />);
    fireEvent.click(screen.getByRole('button', { name: /^decode$/i }));
    expect(props.onDecodeText).toHaveBeenCalled();
  });

  it('decodes a dropped file', () => {
    const props = baseProps();
    render(<ASN1InputTab {...props} />);
    const file = new File(['3000'], 'a.der');
    fireEvent.drop(textarea(), { dataTransfer: { files: [file], types: ['Files'] } });
    expect(props.onDecodeFile).toHaveBeenCalledWith(file);
  });

  it('ignores a drop without files', () => {
    const props = baseProps();
    render(<ASN1InputTab {...props} />);
    fireEvent.drop(textarea(), { dataTransfer: { files: [], types: ['text/plain'] } });
    expect(props.onDecodeFile).not.toHaveBeenCalled();
  });

  it('decodes a file picked via Upload', () => {
    const props = baseProps();
    const { container } = render(<ASN1InputTab {...props} />);
    const input = container.querySelector('input[type="file"]')!;
    expect(input).toHaveAttribute('accept', '.pem,.der,.cer,.crt,.p7m,.p7s,.b64');
    const file = new File(['3000'], 'a.pem');
    fireEvent.change(input, { target: { files: [file] } });
    expect(props.onDecodeFile).toHaveBeenCalledWith(file);
  });

  it('forwards typing to onValueChange', () => {
    const props = baseProps();
    render(<ASN1InputTab {...props} />);
    fireEvent.change(textarea(), { target: { value: '30 00' } });
    expect(props.onValueChange).toHaveBeenCalledWith('30 00');
  });

  it('shows the error alert', () => {
    render(<ASN1InputTab {...baseProps({ error: 'bad data' })} />);
    expect(screen.getByRole('alert')).toHaveTextContent('bad data');
  });

  it('ignores a dropped or picked file while a decode is running', () => {
    const props = baseProps({ isLoading: true });
    const { container } = render(<ASN1InputTab {...props} />);
    const file = new File(['3000'], 'a.der');
    const drop = fireEvent.drop(textarea(), { dataTransfer: { files: [file], types: ['Files'] } });
    fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [file] } });
    expect(props.onDecodeFile).not.toHaveBeenCalled();
    // The drop is still taken, so the browser does not open the file instead.
    expect(drop).toBe(false);
  });
});
