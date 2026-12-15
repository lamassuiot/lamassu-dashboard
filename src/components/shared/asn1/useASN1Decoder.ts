import { useState, useCallback, useEffect, useRef } from 'react';
import { ASN1_TYPE_NONE, decodeAsn1, inputToBytes } from './asn1-decode';

interface UseASN1DecoderReturn {
  isLoading: boolean;
  error: string;
  /** Last successfully decoded input, as DER bytes. */
  bytes: Uint8Array | null;
  wantHex: boolean;
  wantDef: boolean;
  setWantHex: (value: boolean) => void;
  setWantDef: (value: boolean) => void;
  /** Decodes pasted PEM, hex or Base64; returns the bytes, or null (with `error` set) when they are not ASN.1. */
  decodeText: (text: string) => Uint8Array | null;
  decodeFile: (file: File) => Promise<Uint8Array | null>;
}

/**
 * Largest input the page decodes. A bigger file would freeze the tab while it is hex-encoded and every node of the
 * tree is rendered; anything real here (certificates, CRLs, CMS, CMP messages) is far smaller.
 */
export const MAX_DECODER_INPUT_BYTES = 5 * 1024 * 1024;

const tooLarge = (size: number) =>
  `The data is too large to decode here (${(size / 1024 / 1024).toFixed(1)} MiB; the limit is ${MAX_DECODER_INPUT_BYTES / 1024 / 1024} MiB).`;

const isTextByte = (byte: number) => byte === 0x09 || byte === 0x0a || byte === 0x0d || (byte >= 0x20 && byte <= 0x7e);

/**
 * Turns raw file bytes into a string `decodeText` understands: text files (PEM, hex, Base64) pass through as ASCII,
 * binary files (DER) become an uppercase hex string so no byte is lost to text decoding.
 */
export function fileBytesToDecoderInput(fileBytes: Uint8Array): string {
  const hasBom = fileBytes[0] === 0xef && fileBytes[1] === 0xbb && fileBytes[2] === 0xbf;
  const bytes = hasBom && fileBytes.length > 3 && fileBytes.subarray(3).every(isTextByte) ? fileBytes.subarray(3) : fileBytes;
  if (bytes.every(isTextByte)) return new TextDecoder('ascii').decode(bytes);
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
}

function readOption(key: string, fallback: boolean): boolean {
  try {
    const saved = localStorage.getItem(key);
    return saved === null ? fallback : saved === 'true';
  } catch {
    return fallback;
  }
}

function saveOption(key: string, value: boolean): void {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // Private mode or blocked storage: the option just isn't remembered.
  }
}

/** Input handling for the ASN.1 decoder page; decoding and display live in Asn1Viewer. */
export const useASN1Decoder = (): UseASN1DecoderReturn => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [wantHex, setWantHex] = useState(() => readOption('wantHex', true));
  const [wantDef, setWantDef] = useState(() => readOption('wantDef', true));

  // Each decode takes a number; a file read that finishes after a newer decode started is dropped.
  const latestRequest = useRef(0);

  useEffect(() => saveOption('wantHex', wantHex), [wantHex]);
  useEffect(() => saveOption('wantDef', wantDef), [wantDef]);

  const decodeInput = useCallback((text: string): Uint8Array | null => {
    setError('');
    try {
      const decoded = inputToBytes(text);
      if (decoded.length > MAX_DECODER_INPUT_BYTES) throw new Error(tooLarge(decoded.length));
      // Parse once so invalid data is reported here, on the input form, rather than in the viewer.
      decodeAsn1(decoded, ASN1_TYPE_NONE);
      setBytes(decoded);
      return decoded;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The data is not valid ASN.1.');
      return null;
    }
  }, []);

  /** Starts a decode: any file still being read belongs to an older one and will be dropped. */
  const newRequest = useCallback(() => {
    latestRequest.current += 1;
    setIsLoading(false);
    return latestRequest.current;
  }, []);

  const decodeText = useCallback((text: string): Uint8Array | null => {
    newRequest();
    return decodeInput(text);
  }, [newRequest, decodeInput]);

  const decodeFile = useCallback(async (file: File): Promise<Uint8Array | null> => {
    const request = newRequest();
    // Checked before reading: hex-encoding a huge binary file is what would freeze the tab.
    if (file.size > MAX_DECODER_INPUT_BYTES) {
      setError(tooLarge(file.size));
      return null;
    }
    setIsLoading(true);
    let fileBytes: Uint8Array;
    try {
      fileBytes = new Uint8Array(await file.arrayBuffer());
    } catch (e) {
      if (request === latestRequest.current) {
        setIsLoading(false);
        setError(e instanceof Error ? e.message : 'Could not read the file.');
      }
      return null;
    }
    if (request !== latestRequest.current) return null;
    setIsLoading(false);
    return decodeInput(fileBytesToDecoderInput(fileBytes));
  }, [newRequest, decodeInput]);

  return { isLoading, error, bytes, wantHex, wantDef, setWantHex, setWantDef, decodeText, decodeFile };
};
