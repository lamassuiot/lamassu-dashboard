import { describe, it, expect, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { BackgroundCommandContext, type BackgroundCommand } from '@/components/terminal/background';
import { CMP_IR_B64, CRL_B64 } from '@/lib/test-utils/fixtures/asn1';
import { Asn1Viewer } from './Asn1Viewer';
import { ASN1_TYPE_NONE, MAX_ASN1_NODES } from './asn1-decode';

// SEQUENCE { SEQUENCE { INTEGER 5 }, NULL }
const NESTED = new Uint8Array([0x30, 0x07, 0x30, 0x03, 0x02, 0x01, 0x05, 0x05, 0x00]);

const hexByte = (offset: number) => document.querySelector(`[data-offset="${offset}"]`) as HTMLElement;
const isHighlighted = (element: Element) => element.className.includes('bg-primary/15');

describe('Asn1Viewer', () => {
  it('shows the empty message without data', () => {
    render(<Asn1Viewer data={null} emptyMessage="Nothing here" />);
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
  });

  it('decodes a Base64 CMP message and names its fields', () => {
    render(<Asn1Viewer data={CMP_IR_B64} />);
    expect(screen.getByText(/425 bytes · CMP PKI Message/)).toBeInTheDocument();
    expect(screen.getByText('PKIMessage')).toBeInTheDocument();
    expect(screen.getByText('header')).toBeInTheDocument();
    expect(screen.getByText('PKIHeader')).toBeInTheDocument();
    expect(screen.getByText('protectionAlg')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'ASN.1 type' })).toHaveTextContent('Auto-detect: CMP PKI Message');
  });

  it('shows the raw structure with ASN1_TYPE_NONE', () => {
    render(<Asn1Viewer data={CMP_IR_B64} defaultType={ASN1_TYPE_NONE} />);
    expect(screen.queryByText('header')).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'ASN.1 type' })).toHaveTextContent('No type (raw structure)');
  });

  it('reports input that is not ASN.1', () => {
    render(<Asn1Viewer data={new Uint8Array([0x30, 0x10, 0x02])} />);
    expect(screen.getByRole('alert')).toHaveTextContent(/decoding error/i);
  });

  it('reports an overly complex structure in the reusable viewer', () => {
    const body = new Uint8Array(MAX_ASN1_NODES * 3);
    for (let i = 0; i < body.length; i += 3) body.set([0x02, 0x01, 0], i);
    render(<Asn1Viewer data={new Uint8Array([0x30, 0x82, body.length >> 8, body.length & 0xff, ...body])} />);
    expect(screen.getByRole('alert')).toHaveTextContent(/too complex/i);
  });

  it('reports text it cannot turn into bytes', () => {
    render(<Asn1Viewer data="not, asn1!" />);
    expect(screen.getByRole('alert')).toHaveTextContent(/unrecognized input/i);
  });

  it('warns about trailing bytes', () => {
    render(<Asn1Viewer data={new Uint8Array([0x05, 0x00, 0xff])} />);
    expect(screen.getByText(/1 byte after the top-level element was not decoded/)).toBeInTheDocument();
  });

  it('collapses and expands rows with native buttons, keeping focus', () => {
    render(<Asn1Viewer data={NESTED} />);
    const [outer] = screen.getAllByRole('button', { expanded: true });
    // A real <button> gets Enter, Space and focus handling from the browser.
    expect(outer.tagName).toBe('BUTTON');
    expect(outer).toHaveAttribute('type', 'button');
    expect(screen.getByText('NULL')).toBeInTheDocument();

    outer.focus();
    fireEvent.click(outer);
    expect(outer).toHaveAttribute('aria-expanded', 'false');
    expect(outer.isConnected).toBe(true);
    expect(document.activeElement).toBe(outer);
    expect(screen.queryByText('NULL')).not.toBeInTheDocument();

    fireEvent.click(outer);
    expect(screen.getByText('NULL')).toBeInTheDocument();
  });

  it('renders leaf rows as plain elements, not buttons', () => {
    render(<Asn1Viewer data={NESTED} />);
    expect(screen.getByText('NULL').closest('[title^="Offset"]')!.tagName).toBe('DIV');
  });

  it('collapse all and expand all', () => {
    render(<Asn1Viewer data={NESTED} />);
    fireEvent.click(screen.getByRole('button', { name: /collapse all/i }));
    expect(screen.queryByText('INTEGER')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /expand all/i }));
    expect(screen.getByText('INTEGER')).toBeInTheDocument();
  });

  it('highlights the bytes of a hovered tree row', () => {
    render(<Asn1Viewer data={NESTED} />);
    fireEvent.mouseEnter(screen.getByText('INTEGER').closest('[title^="Offset"]')!);
    // INTEGER 5 is bytes 4..6.
    expect([4, 5, 6].every(offset => isHighlighted(hexByte(offset)))).toBe(true);
    expect(isHighlighted(hexByte(3))).toBe(false);
    expect(isHighlighted(hexByte(7))).toBe(false);
  });

  it('highlights the innermost element of a hovered hex byte', () => {
    render(<Asn1Viewer data={NESTED} />);
    fireEvent.mouseMove(hexByte(8));
    // NULL is bytes 7..8; the row of the NULL node is marked too.
    expect(isHighlighted(hexByte(7))).toBe(true);
    expect(isHighlighted(hexByte(6))).toBe(false);
    expect(screen.getByText('NULL').closest('[title^="Offset"]')!.className).toContain('border-primary');
  });

  it('shows header and content bytes in the merged view', () => {
    render(<Asn1Viewer data={NESTED} />);
    fireEvent.click(screen.getByRole('switch', { name: /merged view/i }));
    const integerRow = screen.getByText('INTEGER').closest('[title^="Offset"]') as HTMLElement;
    expect(within(integerRow).getByText('02 01 05')).toBeInTheDocument();
  });

  describe('OpenSSL tab', () => {
    const ASN1PARSE_OUTPUT = '    0:d=0  hl=4 l= 421 cons: SEQUENCE\n    4:d=1  hl=3 l= 174 cons:  SEQUENCE';
    const openSslTab = () => screen.queryByRole('tab', { name: 'OpenSSL' });

    const renderWithBackground = (run: BackgroundCommand) => render(
      <BackgroundCommandContext.Provider value={run}>
        <Asn1Viewer data={CMP_IR_B64} />
      </BackgroundCommandContext.Provider>,
    );

    const openTab = async () => {
      await act(async () => {
        fireEvent.mouseDown(openSslTab()!);
      });
    };

    it('is not offered when the browser terminal is not enabled', () => {
      render(<Asn1Viewer data={CMP_IR_B64} />);
      expect(openSslTab()).not.toBeInTheDocument();
      expect(screen.getByText('Hex dump')).toBeInTheDocument();
    });

    it('runs OpenSSL in the background only once the tab is opened, and shows its output', async () => {
      const run = vi.fn<BackgroundCommand>(async () => ({ exitCode: 0, stdout: ASN1PARSE_OUTPUT, stderr: '' }));
      renderWithBackground(run);
      expect(screen.getByRole('tab', { name: 'Hex dump', selected: true })).toBeInTheDocument();
      expect(run).not.toHaveBeenCalled();

      await openTab();

      expect(run).toHaveBeenCalledTimes(1);
      expect(run).toHaveBeenCalledWith('/bin/sh', ['-c', 'base64 -d | openssl asn1parse -inform DER -i'], `${CMP_IR_B64}\n`);
      expect(await screen.findByText(/hl=4 l= 421 cons: SEQUENCE/)).toBeInTheDocument();
      expect(screen.getByText('$ openssl asn1parse -inform DER -i')).toBeInTheDocument();

      // Back and forth between tabs reuses the result.
      fireEvent.mouseDown(screen.getByRole('tab', { name: 'Hex dump' }));
      await openTab();
      expect(run).toHaveBeenCalledTimes(1);
    });

    it('shows the progress while OpenSSL runs', async () => {
      const run = vi.fn<BackgroundCommand>(() => new Promise(() => {}));
      renderWithBackground(run);
      await openTab();
      expect(screen.getByRole('status')).toHaveTextContent(/running openssl asn1parse/i);
    });

    it('waits for a stale run before inspecting new data and never shows its output', async () => {
      let finishFirst!: (result: { exitCode: number; stdout: string; stderr: string }) => void;
      let finishSecond!: (result: { exitCode: number; stdout: string; stderr: string }) => void;
      const run = vi.fn<BackgroundCommand>()
        .mockImplementationOnce(() => new Promise(resolve => { finishFirst = resolve; }))
        .mockImplementationOnce(() => new Promise(resolve => { finishSecond = resolve; }));
      const view = renderWithBackground(run);
      await openTab();
      view.rerender(<BackgroundCommandContext.Provider value={run}><Asn1Viewer data={CRL_B64} /></BackgroundCommandContext.Provider>);
      expect(run).toHaveBeenCalledTimes(1);
      await act(async () => { finishFirst({ exitCode: 0, stdout: 'old output', stderr: '' }); });
      expect(run).toHaveBeenCalledTimes(2);
      expect(screen.queryByText('old output')).not.toBeInTheDocument();
      await act(async () => { finishSecond({ exitCode: 0, stdout: 'new output', stderr: '' }); });
      expect(screen.getByText('new output')).toBeInTheDocument();
      expect(run).toHaveBeenCalledTimes(2);
    });

    it('shows the OpenSSL error and retries on request', async () => {
      const run = vi.fn<BackgroundCommand>()
        .mockResolvedValueOnce({ exitCode: 1, stdout: '', stderr: 'unable to load' })
        .mockResolvedValueOnce({ exitCode: 0, stdout: ASN1PARSE_OUTPUT, stderr: '' });
      renderWithBackground(run);
      await openTab();

      expect(await screen.findByText('OpenSSL failed')).toBeInTheDocument();
      expect(screen.getByText('unable to load')).toBeInTheDocument();

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /retry/i }));
      });
      expect(await screen.findByText(/hl=4 l= 421 cons: SEQUENCE/)).toBeInTheDocument();
      expect(run).toHaveBeenCalledTimes(2);
    });

    it('reports a background terminal that refuses the task', async () => {
      const run = vi.fn<BackgroundCommand>(async () => {
        throw new Error('Close the terminal before running a background task.');
      });
      renderWithBackground(run);
      await openTab();
      expect(await screen.findByText(/close the terminal/i)).toBeInTheDocument();
    });
  });

  it('highlights field and definition names with the primary colour when colours are off', () => {
    render(<Asn1Viewer data={CRL_B64} />);
    const names = () => [screen.getByText('CertificateList'), screen.getAllByText('tbsCertList')[0]];
    for (const name of names()) expect(name).not.toHaveClass('text-primary');

    fireEvent.click(screen.getByRole('switch', { name: 'Colors' }));

    for (const name of names()) expect(name).toHaveClass('text-primary');
  });

  it('says how many bytes the hex dump leaves out, in the singular for one', () => {
    // OCTET STRING with 16381 content bytes: 16385 bytes, one past the 16 KiB the hex dump shows.
    const bytes = new Uint8Array(16385);
    bytes.set([0x04, 0x82, 0x3f, 0xfd]);
    render(<Asn1Viewer data={bytes} />);
    expect(screen.getByText('… 1 more byte not shown.')).toBeInTheDocument();
  });

  it('can hide the hex dump and show the Base64 form', () => {
    render(<Asn1Viewer data={NESTED} showHexDump={false} showBase64 />);
    expect(screen.queryByText('Hex dump')).not.toBeInTheDocument();
    expect(screen.getByText('MAcwAwIBBQUA')).toBeInTheDocument();
  });
});
