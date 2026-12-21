import { markedSelected } from '../conditions';
import type { TourData, TourDefinition } from '../types';
import { CA_LIST, SECTION_PADDING } from './shared';

export const CROSS_SIGN_CA_TOUR_ID = 'cross-sign-ca';

const CROSS_SIGN_FORM = { route: '/certificate-authorities/cross-sign', resumeAt: 'pair' };
const CA_DETAILS = '/certificate-authorities/details';

const PAIR = '[data-tour="cross-sign-pair"]';
const SUBMIT = '[data-tour="cross-sign-submit"]';

const signerOf = (data: TourData) => data.signerName || 'The signer CA';
const targetOf = (data: TourData) => data.targetName || 'the target CA';

/** Reads a string the cross-sign form left in the navigation state of the new CA's page. */
const fromState = (key: string) => (state: unknown) => {
  const value = (state as Record<string, unknown> | null)?.[key];
  return typeof value === 'string' ? value : undefined;
};

/** Walks through the real cross-sign form. Nothing is signed until the user submits it. */
export const crossSignCaTour: TourDefinition = {
  id: CROSS_SIGN_CA_TOUR_ID,
  title: 'Cross-sign a CA',
  steps: [
    {
      id: 'intro',
      route: CA_LIST,
      title: 'Cross-sign a CA',
      content: 'Cross-signing gives an existing CA a second certificate, signed by another CA. It keeps its key and subject, so ==everything it already issued validates through either issuer==. Use it to move to a new root without reissuing certificates, or to be trusted by clients of another PKI.',
    },
    {
      id: 'open',
      route: CA_LIST,
      target: '[data-tour="cross-sign-button"]',
      placement: 'bottom',
      advanceOnClick: true,
      title: 'Open cross-signing',
      content: 'Click Cross Sign to open the form.',
    },
    {
      id: 'pair',
      ...CROSS_SIGN_FORM,
      target: PAIR,
      spotlightPadding: SECTION_PADDING,
      placement: 'bottom',
      interactive: true,
      isComplete: markedSelected(PAIR),
      pendingHint: 'Pick the signer and the target CA to continue.',
      title: 'Choose signer and target',
      content: 'The signer issues the new certificate, for example your new root. The target receives it, for example the old root or an intermediate you want under the new root. Click a slot to pick a CA, or Swap them. Both must be active and keep their private key in the KMS.',
    },
    {
      id: 'preview',
      ...CROSS_SIGN_FORM,
      target: '[data-tour="cross-sign-preview"]',
      spotlightPadding: SECTION_PADDING,
      placement: 'bottom',
      title: 'Check the result',
      content: 'The cross certificate takes the subject and public key of the target, and the signer as issuer. That is why what the target already issued chains up to either CA.',
    },
    {
      id: 'expiration',
      ...CROSS_SIGN_FORM,
      target: '[data-tour="cross-sign-expiration"]',
      spotlightPadding: SECTION_PADDING,
      placement: 'bottom',
      interactive: true,
      title: 'Expiration',
      content: "It defaults to the target's own expiry, capped at the signer's. A cross certificate that outlives the signer stops validating when the signer expires.",
    },
    {
      id: 'profile',
      ...CROSS_SIGN_FORM,
      target: '[data-tour="cross-sign-profile"]',
      spotlightPadding: SECTION_PADDING,
      placement: 'top',
      interactive: true,
      title: 'Default issuance profile',
      content: 'The cross certificate is stored as a new CA entry. This profile applies when that entry issues certificates; it is inherited from the target when it has one.',
    },
    {
      id: 'submit',
      ...CROSS_SIGN_FORM,
      allowPageInteraction: true,
      target: SUBMIT,
      spotlightPadding: SECTION_PADDING,
      tooltipAnchor: `${SUBMIT} button[type="submit"]`,
      placement: 'top',
      // Only the redirect after a successful cross-sign counts, not opening another CA's details.
      advanceOnRoute: CA_DETAILS,
      advanceOnRouteState: 'crossSigned',
      capture: { signerName: fromState('signerName'), targetName: fromState('targetName') },
      pendingHint: 'The guide continues once the CA is cross-signed.',
      title: 'Cross-sign',
      content: 'Fix any issue listed above the button and read the warnings, then click Cross-sign. The signer signs a certificate for the key the target keeps in the KMS.',
    },
    {
      id: 'done',
      route: CA_DETAILS,
      resumeAt: false,
      disableBack: true,
      title: 'CA cross-signed',
      content: data => `${signerOf(data)} issued a certificate for ${targetOf(data)}. This page shows it as a new CA entry. Distribute it to clients that trust ${data.signerName || 'the signer'} so they can validate what ${targetOf(data)} issues.`,
    },
  ],
};
