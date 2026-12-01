'use client';

import { getStoredAccessToken, isAuthEnabled } from './auth-session';
import { getActiveTenantId } from '@/contexts/TenantContext';

interface ApiFetchOptions extends RequestInit {
  auth?: boolean;
}

const resolveAccessTokenForRequest = (auth: boolean): string | null => {
  if (!auth) {
    return null;
  }

  if (!isAuthEnabled()) {
    return null;
  }

  const accessToken = getStoredAccessToken();

  if (!accessToken) {
    throw new Error('User not authenticated.');
  }

  return accessToken;
};

export const TENANT_ID_HEADER = 'X-Tenant-ID';

export const createApiHeaders = (
  headers?: HeadersInit,
  auth = true,
): Headers => {
  const resolvedHeaders = new Headers(headers);

  if (!resolvedHeaders.has(TENANT_ID_HEADER)) {
    resolvedHeaders.set(TENANT_ID_HEADER, getActiveTenantId());
  }

  if (!auth) {
    return resolvedHeaders;
  }

  const accessToken = resolveAccessTokenForRequest(auth);

  if (accessToken) {
    resolvedHeaders.set('Authorization', `Bearer ${accessToken}`);
  } else {
    resolvedHeaders.delete('Authorization');
  }

  return resolvedHeaders;
};

export const apiFetch = async (
  input: RequestInfo | URL,
  { auth = true, headers, ...init }: ApiFetchOptions = {},
): Promise<Response> =>
  fetch(input, {
    ...init,
    headers: createApiHeaders(headers, auth),
  });
