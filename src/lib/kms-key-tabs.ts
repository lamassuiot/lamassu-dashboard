const SIGNING_ONLY_TABS = new Set(['sign-verify', 'generate-csr']);
const KEM_ONLY_TABS = new Set(['encapsulate-decapsulate']);

/** A deep link may name a tab that does not apply to this kind of key; fall back to the first tab. */
export function resolveKeyTab(tab: string, isKemKey: boolean): string {
  const unavailable = isKemKey ? SIGNING_ONLY_TABS : KEM_ONLY_TABS;
  return unavailable.has(tab) ? 'information' : tab;
}
