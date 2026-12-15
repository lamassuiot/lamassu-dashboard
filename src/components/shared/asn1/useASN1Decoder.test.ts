import { describe, it, expect, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { fileBytesToDecoderInput, MAX_DECODER_INPUT_BYTES, useASN1Decoder } from './useASN1Decoder';

const DER = new Uint8Array([0x30, 0x03, 0x02, 0x01, 0x05]);

describe('fileBytesToDecoderInput', () => {
  it('passes PEM text through unchanged', () => {
    const pem = '-----BEGIN CERTIFICATE-----\nMAA=\n-----END CERTIFICATE-----\n';
    expect(fileBytesToDecoderInput(new TextEncoder().encode(pem))).toBe(pem);
  });

  it('hex-encodes binary DER', () => {
    expect(fileBytesToDecoderInput(DER)).toBe('3003020105');
  });

  it('strips a UTF-8 BOM from a PEM file', () => {
    const pem = '-----BEGIN CERTIFICATE-----\r\nMAA=\r\n-----END CERTIFICATE-----\r\n';
    const bytes = new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode(pem)]);
    expect(fileBytesToDecoderInput(bytes)).toBe(pem);
  });

  it('returns an empty string for an empty file', () => {
    expect(fileBytesToDecoderInput(new Uint8Array())).toBe('');
  });
});

describe('useASN1Decoder', () => {
  const decode = async (run: (hook: ReturnType<typeof useASN1Decoder>) => Uint8Array | null | Promise<Uint8Array | null>) => {
    const { result } = renderHook(() => useASN1Decoder());
    let bytes: Uint8Array | null = null;
    await act(async () => {
      bytes = await run(result.current);
    });
    return { result, bytes };
  };

  it('decodes text into bytes', async () => {
    const { result, bytes } = await decode(hook => hook.decodeText('MAMCAQU='));
    expect(bytes).toEqual(DER);
    expect(result.current.bytes).toEqual(DER);
    expect(result.current.error).toBe('');
  });

  it('decodes a binary DER file', async () => {
    const { bytes } = await decode(hook => hook.decodeFile(new File([DER], 'a.der')));
    expect(bytes).toEqual(DER);
  });

  it('decodes a binary DER file containing bytes that are invalid UTF-8', async () => {
    // INTEGER 0x80FF: both bytes are invalid UTF-8 on their own and get mangled by file.text().
    const der = new Uint8Array([0x30, 0x04, 0x02, 0x02, 0x80, 0xff]);
    const { bytes } = await decode(hook => hook.decodeFile(new File([der], 'b.der')));
    expect(bytes).toEqual(der);
  });

  it('reports data that is not ASN.1 and keeps the previous bytes', async () => {
    const { result } = renderHook(() => useASN1Decoder());
    await act(async () => {
      await result.current.decodeText('3003020105');
    });
    let bytes: Uint8Array | null = DER;
    await act(async () => {
      bytes = await result.current.decodeText('301002');
    });
    expect(bytes).toBeNull();
    expect(result.current.error).not.toBe('');
    expect(result.current.bytes).toEqual(DER);
  });

  it('refuses a file over the size limit before reading it', async () => {
    const arrayBuffer = vi.fn();
    const huge = { size: MAX_DECODER_INPUT_BYTES + 1, arrayBuffer } as unknown as File;
    const { result, bytes } = await decode(hook => hook.decodeFile(huge));
    expect(bytes).toBeNull();
    expect(arrayBuffer).not.toHaveBeenCalled();
    expect(result.current.error).toMatch(/too large/i);
    expect(result.current.isLoading).toBe(false);
  });

  it('refuses pasted data over the size limit', async () => {
    const { result, bytes } = await decode(hook => hook.decodeText('00'.repeat(MAX_DECODER_INPUT_BYTES + 1)));
    expect(bytes).toBeNull();
    expect(result.current.error).toMatch(/too large/i);
  });

  it('keeps the latest file when an earlier one finishes reading last', async () => {
    let finishFirst!: (buffer: ArrayBuffer) => void;
    const first = { size: 5, arrayBuffer: () => new Promise<ArrayBuffer>(resolve => { finishFirst = resolve; }) } as unknown as File;
    const second = new File([new Uint8Array([0x05, 0x00])], 'b.der');
    const { result } = renderHook(() => useASN1Decoder());

    let firstResult: Promise<Uint8Array | null>;
    await act(async () => {
      firstResult = result.current.decodeFile(first);
      await result.current.decodeFile(second);
    });
    await act(async () => {
      finishFirst(DER.buffer.slice(0));
      expect(await firstResult).toBeNull();
    });

    expect(result.current.bytes).toEqual(new Uint8Array([0x05, 0x00]));
    expect(result.current.isLoading).toBe(false);
  });

  it('ignores a file read failure after a newer text decode', async () => {
    let rejectRead!: (error: Error) => void;
    const file = { size: 5, arrayBuffer: () => new Promise<ArrayBuffer>((_, reject) => { rejectRead = reject; }) } as unknown as File;
    const { result } = renderHook(() => useASN1Decoder());
    let pending!: Promise<Uint8Array | null>;
    await act(async () => {
      pending = result.current.decodeFile(file);
      result.current.decodeText('3003020105');
    });
    await act(async () => {
      rejectRead(new Error('Read failed'));
      expect(await pending).toBeNull();
    });
    expect(result.current.error).toBe('');
    expect(result.current.bytes).toEqual(DER);
    expect(result.current.isLoading).toBe(false);
  });
});
