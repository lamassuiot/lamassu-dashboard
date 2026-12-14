import { config } from 'zod';

// Zod probes `new Function` to speed up object parsing. The Content-Security-Policy (nginx.conf) forbids
// eval, so the probe fails, Zod falls back to this same mode, and the browser reports a CSP violation
// on every page. Opting out up front keeps the behaviour and drops the noise. The setting is global
// (globalThis), so it also covers @lamassuiot/mfe-sdk's manifest parsing.
config({ jitless: true });
