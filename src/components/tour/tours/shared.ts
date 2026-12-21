import type { TourData } from '../types';

/** Breathing room around form sections; buttons are spotlighted exactly. */
export const SECTION_PADDING = 12;

export const CA_LIST = '/certificate-authorities';

/** Quotes a value for a CSS attribute selector. */
const cssString = (value: string) => `"${value.replace(/["\\]/g, String.raw`\$&`)}"`;

/** Actions menu button of a CA in the CA table, by ID (several CAs can share a name); any CA's without one. */
export const actionsButtonOf = (data: TourData) =>
  data.caId ? `button[data-ca-actions=${cssString(data.caId)}]` : 'button[data-ca-actions]';
