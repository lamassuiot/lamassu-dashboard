/**
 * Navigation state that create forms pass to the page they open after a successful submit. The guided tours advance
 * on the flags (`TourStep.advanceOnRouteState`) and read the names from it, so forms and tours share these
 * definitions: renaming a field breaks the type check on both sides instead of silently stalling a guide.
 */

/** Set by "New Key Pair" on the CA list after the CA is created. */
export interface CaCreatedState {
  caCreated: true;
  createdCaId: string;
  createdCaName: string;
}

/** Set by the cross-sign form on the details page of the new CA entry. */
export interface CrossSignedState {
  crossSigned: true;
  signerName: string;
  targetName: string;
}

/** Set by the RA form on the RA list after a new RA is created. */
export interface RaCreatedState {
  raCreated: true;
}

export const CA_CREATED = 'caCreated' satisfies keyof CaCreatedState;
export const CROSS_SIGNED = 'crossSigned' satisfies keyof CrossSignedState;
export const RA_CREATED = 'raCreated' satisfies keyof RaCreatedState;

/** Reads a string field of a submit state; undefined when the navigation carries no such state. */
export function submitStateField<State>(key: Extract<keyof State, string>) {
  return (state: unknown): string | undefined => {
    const value = state && typeof state === 'object' ? (state as Record<string, unknown>)[key] : undefined;
    return typeof value === 'string' ? value : undefined;
  };
}
