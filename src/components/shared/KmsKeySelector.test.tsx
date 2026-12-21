import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { KmsKeySelector } from './KmsKeySelector';
import type { ApiKmsKey } from '@/lib/kms-data';

const { fetchKmsKeysMock } = vi.hoisted(() => ({ fetchKmsKeysMock: vi.fn() }));

vi.mock('@/lib/kms-data', () => ({ fetchKmsKeys: fetchKmsKeysMock }));
vi.mock('@/components/ui/sheet', () => ({
  Sheet: ({ open, children }: { open: boolean; children: React.ReactNode }) => (open ? <div>{children}</div> : null),
  SheetHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SheetTitle: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SheetDescription: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/shared/ResizableSheetContent', () => ({
  ResizableSheetContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/shared/CryptoEngineViewer', () => ({ CryptoEngineViewer: () => <span>engine</span> }));
vi.mock('@/components/shared/KeyStrengthIndicator', () => ({ KeyStrengthIndicator: () => <span>strength</span> }));

const key = (name: string, algorithm: string, size: number): ApiKmsKey => ({
  pkcs11_uri: `pkcs11:object=${name}`,
  key_id: name,
  name,
  aliases: [],
  engine_id: 'engine-1',
  has_private_key: true,
  algorithm,
  size,
  public_key: '',
  creation_ts: '2026-01-01T00:00:00Z',
  metadata: {},
});

const openSelector = async (excludeKem?: boolean) => {
  render(<KmsKeySelector onValueChange={vi.fn()} allCryptoEngines={[]} excludeKem={excludeKem} />);
  fireEvent.click(screen.getByRole('button', { name: /Select KMS Key/ }));
  await waitFor(() => expect(fetchKmsKeysMock).toHaveBeenCalled());
};

describe('KmsKeySelector', () => {
  beforeEach(() => {
    fetchKmsKeysMock.mockResolvedValue({
      next: null,
      list: [key('signing-key', 'ECDSA', 256), key('kem-key', 'ML-KEM', 768)],
    });
  });

  it('lists key encapsulation keys by default', async () => {
    await openSelector();

    expect(await screen.findByText('kem-key')).toBeInTheDocument();
    expect(screen.getByText('signing-key')).toBeInTheDocument();
  });

  it('hides key encapsulation keys when asked to', async () => {
    await openSelector(true);

    expect(await screen.findByText('signing-key')).toBeInTheDocument();
    expect(screen.queryByText('kem-key')).not.toBeInTheDocument();
  });
});
