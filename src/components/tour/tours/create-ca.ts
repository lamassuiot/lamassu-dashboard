import { displayedTextMatches, inputValueMatches, noInvalidFieldsIn } from '../conditions';
import type { TourData, TourDefinition } from '../types';
import { ISSUE_CERTIFICATE_TOUR_ID } from './issue-certificate';
import { CA_LIST, SECTION_PADDING, actionsButtonOf } from './shared';

export const CREATE_CA_TOUR_ID = 'create-ca';

const CA_METHODS = '/certificate-authorities/new';
const CA_GENERATE = { route: '/certificate-authorities/new/generate', resumeAt: 'crypto-engine' };

const ENGINE = '[data-tour="ca-engine"]';
const KEY_SPEC = '[data-tour="ca-key-spec"]';
const CA_TYPE = '[data-tour="ca-type"]';
const CA_NAME = '[data-tour="ca-name"]';
const SUBJECT = '[data-tour="ca-subject"]';
const CA_PROFILE = '[data-tour="ca-certificate-profile"]';
const EXPIRATION = '[data-tour="ca-expiration"]';
const ISSUANCE_PROFILE = '[data-tour="ca-issuance-profile"]';

const createdCaName = (data: TourData) => data.caName || 'Your new CA';

/**
 * Walks through the real "New Key Pair" form. Nothing is created until the user submits it. The last step
 * offers to continue with the certificate issuance guide for the new CA.
 */
export const createCaTour: TourDefinition = {
  id: CREATE_CA_TOUR_ID,
  title: 'Create a CA',
  nextTourId: ISSUE_CERTIFICATE_TOUR_ID,
  steps: [
    {
      id: 'intro',
      route: CA_LIST,
      title: 'Create a Certification Authority',
      content: 'A CA signs the certificates of your devices and services. This guide creates one whose private key is generated and kept by a crypto engine of the KMS. You fill in the real form, and nothing is created until you submit it.',
    },
    {
      id: 'open-create',
      route: CA_LIST,
      target: '[data-tour="create-ca-button"]',
      placement: 'bottom',
      advanceOnClick: true,
      title: 'Start the creation',
      content: 'Click Create New CA to choose how the CA is provisioned.',
    },
    {
      id: 'choose-method',
      route: CA_METHODS,
      target: '[data-method-option="generate"]',
      placement: 'bottom',
      advanceOnClick: true,
      title: 'Generate a new key pair',
      content: 'You can generate a new key, reuse a key already in the KMS, or import a CA created elsewhere. Select New Key Pair: the private key is created inside the KMS and never leaves it.',
    },
    {
      id: 'crypto-engine',
      ...CA_GENERATE,
      target: ENGINE,
      spotlightPadding: SECTION_PADDING,
      placement: 'bottom',
      interactive: true,
      isComplete: noInvalidFieldsIn(ENGINE),
      pendingHint: 'Select a crypto engine to continue.',
      title: 'Choose the crypto engine',
      content: 'The crypto engine stores the private key and signs with it, for example an HSM, a cloud KMS or the software filesystem engine. For production CAs prefer an HSM or a cloud KMS.',
    },
    {
      id: 'key-spec',
      ...CA_GENERATE,
      target: KEY_SPEC,
      spotlightPadding: SECTION_PADDING,
      placement: 'bottom',
      interactive: true,
      isComplete: displayedTextMatches('#keySpec', text => text.length > 0),
      pendingHint: 'Select a key type and size to continue.',
      title: 'Key algorithm',
      content: 'ECDSA P-384 is a good choice for a CA: strong, compact and widely supported. Choose RSA 3072 or 4096 if some of your systems only support RSA. The options depend on the selected engine.',
    },
    {
      id: 'ca-type',
      ...CA_GENERATE,
      target: CA_TYPE,
      spotlightPadding: SECTION_PADDING,
      placement: 'left',
      interactive: true,
      isComplete: noInvalidFieldsIn(CA_TYPE),
      pendingHint: 'Select the parent CA of the intermediate CA to continue.',
      title: 'Root or intermediate',
      content: 'A Root CA is self-signed and anchors the trust chain. An Intermediate CA is signed by an existing, active parent CA, which you select here. A common setup keeps the root for signing intermediates and issues device certificates from an intermediate.',
    },
    {
      id: 'ca-name',
      ...CA_GENERATE,
      target: CA_NAME,
      spotlightPadding: SECTION_PADDING,
      placement: 'bottom',
      interactive: true,
      isComplete: inputValueMatches('#caName', value => value.trim().length > 0),
      pendingHint: 'Type a name for the CA to continue.',
      title: 'Name the CA',
      content: 'The name becomes the Common Name (CN) of the CA certificate. Choose one that tells its purpose, for example "Factory Devices Issuing CA".',
    },
    {
      id: 'subject',
      ...CA_GENERATE,
      target: SUBJECT,
      spotlightPadding: SECTION_PADDING,
      placement: 'left',
      interactive: true,
      isComplete: inputValueMatches('#country', value => value === '' || /^[A-Za-z]{2}$/.test(value)),
      pendingHint: 'Country must be empty or a 2-letter ISO code, such as ES.',
      title: 'Subject fields (optional)',
      content: 'Add the organization details you want in the certificate subject. All of them are optional.',
    },
    {
      id: 'ca-certificate-profile',
      ...CA_GENERATE,
      target: CA_PROFILE,
      spotlightPadding: SECTION_PADDING,
      placement: 'left',
      interactive: true,
      isComplete: noInvalidFieldsIn(CA_PROFILE),
      pendingHint: 'Fix the highlighted profile fields to continue.',
      title: "CA certificate profile (optional)",
      content: "Controls the CA's own certificate, such as key usages and validity. Keep No Profile to set the validity yourself in the next step.",
    },
    {
      id: 'expiration',
      ...CA_GENERATE,
      target: EXPIRATION,
      spotlightPadding: SECTION_PADDING,
      placement: 'left',
      interactive: true,
      isComplete: noInvalidFieldsIn(EXPIRATION),
      pendingHint: 'Enter a valid expiration to continue.',
      title: 'Expiration',
      content: 'How long the CA certificate is valid, for example 10y for a root CA or 5y for an intermediate. Certificates it issues cannot outlive it. With a CA certificate profile, the profile sets it.',
    },
    {
      id: 'issuance-profile',
      ...CA_GENERATE,
      target: ISSUANCE_PROFILE,
      spotlightPadding: SECTION_PADDING,
      placement: 'left',
      interactive: true,
      isComplete: noInvalidFieldsIn(ISSUANCE_PROFILE),
      pendingHint: 'Select or create an issuance profile to continue.',
      title: 'Default issuance profile',
      content: 'The profile applied by default to the certificates this CA issues: key usages, extended key usages and validity. Select an existing one or create a new one.',
    },
    {
      id: 'submit',
      allowPageInteraction: true,
      ...CA_GENERATE,
      target: '[data-tour="ca-submit"]',
      spotlightPadding: SECTION_PADDING,
      tooltipAnchor: '[data-tour="ca-submit"] button[type="submit"]',
      placement: 'top',
      // Only the redirect after a successful creation counts, not opening the list from the sidebar.
      advanceOnRoute: CA_LIST,
      advanceOnRouteState: 'caCreated',
      capture: {
        caName: state => {
          const name = (state as { createdCaName?: unknown } | null)?.createdCaName;
          return typeof name === 'string' ? name : undefined;
        },
        caId: state => {
          const id = (state as { createdCaId?: unknown } | null)?.createdCaId;
          return typeof id === 'string' ? id : undefined;
        },
      },
      pendingHint: 'The guide continues once the CA is created.',
      title: 'Create the CA',
      content: 'Fix any issue listed above the button, then click Create Certification Authority. The key pair is generated in the selected engine and the CA certificate is issued.',
    },
    {
      id: 'ca-created',
      disableBack: true,
      route: CA_LIST,
      target: data => actionsButtonOf(data),
      // Below the CA's row, centered on it: clear of the actions menu (right-aligned) and of the success toast.
      tooltipAnchor: data => `tr:has(${actionsButtonOf(data)})`,
      placement: 'bottom',
      title: 'CA created',
      content: data => `${createdCaName(data)} is ready to sign certificates. Its actions menu lets you issue certificates, create sub-CAs and more. Continue to issue its first certificate.`,
    },
  ],
};
