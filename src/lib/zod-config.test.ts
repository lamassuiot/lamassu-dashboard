import { describe, expect, it } from 'vitest';
import { config } from 'zod';
import './zod-config';

describe('zod-config', () => {
  it('turns off the eval-based fast path the CSP forbids', () => {
    expect(config().jitless).toBe(true);
  });
});
