/*
 * Worker for user-authored JavaScript alert filters (src/lib/js-filter.ts starts it).
 *
 * A plain file rather than a blob: URL so it gets its own Content Security Policy: nginx.conf serves
 * it with one that allows `new Function` (the filter is compiled from text) but no network or
 * scripts at all, while the dashboard's own policy keeps forbidding eval.
 */
for (const name of ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'importScripts', 'indexedDB', 'caches', 'Worker', 'SharedWorker']) {
  try { Object.defineProperty(self, name, { value: undefined, configurable: false }); } catch (e) { /* already locked */ }
}
self.onmessage = (message) => {
  const { mode, source, event } = message.data;
  try {
    const filter = new Function('event', 'return (' + source + ')(event)');
    if (mode === 'check') {
      self.postMessage({ ok: true });
      return;
    }
    const value = filter(event);
    self.postMessage({ ok: true, returnType: typeof value, match: value === true });
  } catch (error) {
    self.postMessage({ ok: false, error: error instanceof Error ? error.message : String(error) });
  }
};
