import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';

import { server } from '@/lib/test-utils/msw-server';
import { KmsKemOperations } from './KmsKemOperations';

vi.mock('@/lib/toast', () => ({ sileo: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/components/terminal/TerminalContext', () => ({ useRunInTerminal: () => undefined }));

const KMS_API_BASE = 'https://api.test.lamassu.io/kms/v1';

describe('KmsKemOperations', () => {
  it('encapsulates and shows the ciphertext with a masked shared secret', async () => {
    server.use(
      http.post(`${KMS_API_BASE}/keys/kem-key/encapsulate`, () =>
        HttpResponse.json({ shared_key: 'c2VjcmV0', ciphertext: 'Y3Q=' })),
    );
    render(<KmsKemOperations keyId="kem-key" hasPrivateKey />);

    fireEvent.click(screen.getByRole('button', { name: 'Encapsulate' }));

    expect(await screen.findByText('Y3Q=')).toBeInTheDocument();
    expect(screen.getByTestId('secret-value')).not.toHaveTextContent('c2VjcmV0');
    fireEvent.click(screen.getByRole('button', { name: 'Reveal Shared secret (Base64)' }));
    expect(screen.getByTestId('secret-value')).toHaveTextContent('c2VjcmV0');
  });

  it('blocks decapsulation until a valid ciphertext is entered', () => {
    render(<KmsKemOperations keyId="kem-key" hasPrivateKey />);

    expect(screen.getByRole('button', { name: 'Decapsulate' })).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Ciphertext'), { target: { value: 'Y3Q=' } });
    expect(screen.getByRole('button', { name: 'Decapsulate' })).toBeEnabled();
  });

  it('sends hexadecimal ciphertext as base64', async () => {
    let body: any;
    server.use(
      http.post(`${KMS_API_BASE}/keys/kem-key/decapsulate`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ shared_key: 'c2VjcmV0' });
      }),
    );
    render(<KmsKemOperations keyId="kem-key" hasPrivateKey />);

    fireEvent.change(screen.getByLabelText('Ciphertext'), { target: { value: '6374' } });
    fireEvent.click(screen.getByLabelText('Encoding'));
    fireEvent.click(await screen.findByRole('option', { name: 'Hexadecimal' }));
    fireEvent.click(screen.getByRole('button', { name: 'Decapsulate' }));

    await waitFor(() => expect(body).toEqual({ ciphertext: 'Y3Q=' }));
    expect(await screen.findByTestId('secret-value')).not.toHaveTextContent('c2VjcmV0');
  });

  it('keeps encapsulation available but disables decapsulation for public-only keys', () => {
    render(<KmsKemOperations keyId="kem-key" hasPrivateKey={false} />);

    expect(screen.getByRole('button', { name: 'Encapsulate' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Decapsulate' })).not.toBeInTheDocument();
    expect(screen.getByText(/needs the private key/)).toBeInTheDocument();
  });
});
