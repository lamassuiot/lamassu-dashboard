import { allOf, displayedTextMatches, inputValueMatches, noInvalidFieldsIn } from '../conditions';
import type { TourData, TourDefinition } from '../types';

export const CREATE_CA_TOUR_ID = 'create-ca';

/** Breathing room around form sections; buttons are spotlighted exactly. */
const SECTION_PADDING = 12;

const CA_LIST = '/certificate-authorities';
const CA_METHODS = '/certificate-authorities/new';
const CA_GENERATE = { route: '/certificate-authorities/new/generate', resumeAt: 'crypto-engine' };
const CA_ISSUE = '/certificate-authorities/issue-certificate';
const ISSUE_FORM = {
  route: CA_ISSUE,
  resumeAt: 'issue-method',
  matchesSearch: (search: URLSearchParams, data: TourData) =>
    !!data.caId && search.get('caId') === data.caId && !search.get('prefill_cn'),
};

const ENGINE = '[data-tour="ca-engine"]';
const KEY_SPEC = '[data-tour="ca-key-spec"]';
const CA_TYPE = '[data-tour="ca-type"]';
const CA_NAME = '[data-tour="ca-name"]';
const SUBJECT = '[data-tour="ca-subject"]';
const CA_PROFILE = '[data-tour="ca-certificate-profile"]';
const EXPIRATION = '[data-tour="ca-expiration"]';
const ISSUANCE_PROFILE = '[data-tour="ca-issuance-profile"]';
const CERT_SUBJECT = '[data-tour="cert-subject"]';
const CERT_KEY = '[data-tour="cert-key"]';
const CERT_CONFIG = '[data-tour="cert-config"]';
const CERT_SUBMIT = '[data-tour="cert-submit"]';
const CERT_ISSUED = '[data-tour="cert-issued"]';

/** Quotes a value for a CSS attribute selector. */
const cssString = (value: string) => `"${value.replace(/["\\]/g, String.raw`\$&`)}"`;

/** Name the user gave to the CA, captured after successful submission. */
const caNameOf = (data: TourData) => data.caName || 'your new CA';

/** Actions menu button of the new CA in the CA table, by ID: several CAs can share a name. */
const actionsButtonOf = (data: TourData) => `button[data-ca-actions=${cssString(data.caId ?? '')}]`;

/**
 * Walks through the real "New Key Pair" form and then issues a first certificate from the new CA.
 * Nothing is created until the user submits each form.
 */
export const createCaTour: TourDefinition = {
  id: CREATE_CA_TOUR_ID,
  title: 'CA setup guide',
  steps: [
    {
      id: 'intro',
      route: CA_LIST,
      title: 'Create a Certification Authority',
      content: 'This guide walks you through creating a CA whose key pair is generated and managed by the KMS, and then issuing its first certificate. You fill in the real forms, and nothing is created until you submit them.',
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
      content: 'You can generate a new key, reuse a key already in the KMS, or import a CA issued elsewhere. Select New Key Pair, the recommended option.',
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
      content: 'The crypto engine stores the private key and performs the signing operations, for example an HSM, a cloud KMS or the software filesystem engine. Pick one that supports ECDSA P-384, which this guide uses in the next step.',
    },
    {
      id: 'key-spec',
      ...CA_GENERATE,
      target: KEY_SPEC,
      spotlightPadding: SECTION_PADDING,
      placement: 'bottom',
      interactive: true,
      isComplete: allOf(
        displayedTextMatches('#keyType', text => text === 'ECDSA'),
        displayedTextMatches('#keySpec', text => text.startsWith('P-384')),
      ),
      pendingHint: 'Select Key Type ECDSA and curve P-384 to continue. If they are not listed, go back and pick an engine that supports them.',
      title: 'Key algorithm: ECDSA P-384',
      content: 'This guide creates the CA with an ECDSA key on the NIST P-384 curve (secp384r1).',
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
      content: 'A Root CA is self-signed and anchors the trust chain. An Intermediate CA is signed by an existing, active parent CA, which you select here.',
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
      content: "Controls the CA's own certificate, such as key usages and validity. Keep No Profile: this guide sets the CA validity in the next step.",
    },
    {
      id: 'expiration',
      ...CA_GENERATE,
      target: EXPIRATION,
      spotlightPadding: SECTION_PADDING,
      placement: 'left',
      interactive: true,
      isComplete: allOf(
        displayedTextMatches('#ca-exp-type', text => text === 'Duration'),
        inputValueMatches('#ca-exp-duration', value => value.trim().toLowerCase() === '5y'),
      ),
      pendingHint: 'Set a Duration of 5y to continue. If the field is missing, go back and choose No Profile for the CA certificate.',
      title: 'Expiration: 5 years',
      content: 'This guide issues the CA certificate for 5 years. Keep the type Duration and enter 5y.',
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
      content: 'The profile applied by default to the certificates this CA issues. Select an existing one or create a new one.',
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
      advanceOnRoute: CA_ISSUE,
      pendingHint: 'The guide continues on the issuance page.',
      title: 'CA created',
      content: data => `${caNameOf(data)} is ready. Now issue its first certificate: open its actions menu and choose Issue Certificate.`,
    },
    {
      id: 'issue-method',
      ...ISSUE_FORM,
      target: '[data-method-option="generate"]',
      placement: 'bottom',
      advanceOnClick: true,
      title: 'Generate the key in your browser',
      content: data => `The certificate will be signed by ${caNameOf(data)}. Choose Generate Key & CSR In Browser: the key pair is created locally and the private key is never sent to the server.`,
    },
    {
      id: 'cert-subject',
      disableBack: true,
      ...ISSUE_FORM,
      target: CERT_SUBJECT,
      spotlightPadding: SECTION_PADDING,
      placement: 'left',
      interactive: true,
      isComplete: inputValueMatches('#commonName', value => value.trim().length > 0),
      pendingHint: 'Type a Common Name to continue.',
      title: 'Certificate subject',
      content: 'Enter the Common Name of the certificate, for example a device ID or a host name. The other subject fields and the SANs are optional.',
    },
    {
      id: 'cert-key',
      ...ISSUE_FORM,
      target: CERT_KEY,
      spotlightPadding: SECTION_PADDING,
      placement: 'bottom',
      interactive: true,
      title: 'Certificate key',
      content: 'Choose the algorithm of the key pair your browser generates for this certificate.',
    },
    {
      id: 'cert-config',
      ...ISSUE_FORM,
      target: CERT_CONFIG,
      spotlightPadding: SECTION_PADDING,
      placement: 'left',
      interactive: true,
      isComplete: noInvalidFieldsIn(CERT_CONFIG),
      pendingHint: 'Complete the issuance profile settings to continue.',
      title: 'Issuance profile and validity',
      content: 'The issuance profile sets the key usages and the validity of the certificate. It cannot be valid beyond the 5 years of the CA.',
    },
    {
      id: 'cert-submit',
      allowPageInteraction: true,
      ...ISSUE_FORM,
      target: CERT_SUBMIT,
      spotlightPadding: SECTION_PADDING,
      tooltipAnchor: `${CERT_SUBMIT} button`,
      placement: 'top',
      interactive: true,
      advanceWhen: () => !!document.querySelector(CERT_ISSUED),
      pendingHint: 'The guide continues once the certificate is issued.',
      title: 'Issue the certificate',
      content: 'Fix any issue listed above the button, then click Generate & Issue. Your browser generates the key pair and the CSR, and the CA signs it.',
    },
    {
      id: 'cert-issued',
      disableBack: true,
      ...ISSUE_FORM,
      resumeAt: false,
      target: CERT_ISSUED,
      spotlightPadding: SECTION_PADDING,
      placement: 'top',
      interactive: true,
      title: 'Certificate issued',
      content: 'Download the certificate, its chain and the private key now. The private key only exists in this browser, so this is the only chance to save it.',
    },
  ],
};
