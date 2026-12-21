import { inputValueMatches, noInvalidFieldsIn } from '../conditions';
import type { TourData, TourDefinition } from '../types';
import { CA_LIST, SECTION_PADDING, actionsButtonOf } from './shared';

export const ISSUANCE_TOUR_ID = 'issue-certificate';

const CA_ISSUE = '/certificate-authorities/issue-certificate';
const ISSUE_FORM = {
  route: CA_ISSUE,
  resumeAt: 'issue-method',
  // The issuance form of a CA; the device flow (`prefill_cn`) is a different journey.
  matchesSearch: (search: URLSearchParams, data: TourData) =>
    !!search.get('caId') && (!data.caId || search.get('caId') === data.caId) && !search.get('prefill_cn'),
};

const CERT_SUBJECT = '[data-tour="cert-subject"]';
const CERT_KEY = '[data-tour="cert-key"]';
const CERT_CONFIG = '[data-tour="cert-config"]';
const CERT_SUBMIT = '[data-tour="cert-submit"]';
const CERT_ISSUED = '[data-tour="cert-issued"]';

/** Name of the CA handed over by the CA creation guide, if the guide was started from there. */
const signingCaName = (data: TourData) => data.caName || 'the CA you selected';

/**
 * Issues a certificate from a CA with a key pair generated in the browser. Started after the CA creation guide,
 * it points at the new CA; on its own, the user picks any active CA.
 */
export const issuanceTour: TourDefinition = {
  id: ISSUANCE_TOUR_ID,
  title: 'Issue a certificate',
  steps: [
    {
      id: 'intro',
      route: CA_LIST,
      title: 'Issue a certificate',
      content: 'This guide issues a certificate signed by one of your CAs. Your browser generates the key pair, so the private key never reaches the server. You need an active CA: if you have none, follow the Create a CA walkthrough first.',
    },
    {
      id: 'choose-ca',
      route: CA_LIST,
      target: data => actionsButtonOf(data),
      // Below the CA's row, centered on it: clear of the actions menu (right-aligned).
      tooltipAnchor: data => `tr:has(${actionsButtonOf(data)})`,
      placement: 'bottom',
      // Any CA in the list can be chosen, not only the one spotlighted.
      allowPageInteraction: true,
      advanceOnRoute: CA_ISSUE,
      pendingHint: 'The guide continues on the issuance page.',
      title: 'Choose the signing CA',
      content: data => data.caName
        ? `Open the actions menu of ${data.caName} and choose Issue Certificate.`
        : 'Open the actions menu of the CA that will sign the certificate and choose Issue Certificate. The CA must be active.',
    },
    {
      id: 'issue-method',
      ...ISSUE_FORM,
      target: '[data-method-option="generate"]',
      placement: 'bottom',
      advanceOnClick: true,
      title: 'Generate the key in your browser',
      content: data => `The certificate will be signed by ${signingCaName(data)}. Choose Generate Key & CSR In Browser: the key pair is created locally and the private key is never sent to the server.`,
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
      pendingHint: 'Type a Common Name to continue. If the form asks for a CSR instead, click Change method and choose Generate Key & CSR In Browser.',
      title: 'Certificate subject',
      content: 'Enter the Common Name, for example a device ID or a host name. Add Subject Alternative Names (DNS names, IPs) if the certificate is for a server. The other fields are optional.',
    },
    {
      id: 'cert-key',
      ...ISSUE_FORM,
      target: CERT_KEY,
      spotlightPadding: SECTION_PADDING,
      placement: 'bottom',
      interactive: true,
      title: 'Certificate key',
      content: 'Choose the algorithm of the key pair your browser generates. ECDSA P-256 suits most devices; use RSA if the device only supports RSA.',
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
      content: 'The issuance profile sets the key usages and the validity of the certificate. If the CA has a default profile, it is preselected. The certificate cannot be valid beyond the expiration of the CA.',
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
      content: 'Fix any issue listed above the button, then click it to issue. With Generate & Issue your browser creates the key pair and the CSR; with an uploaded CSR the key stays where you generated it. Either way, the CA signs the CSR.',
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
