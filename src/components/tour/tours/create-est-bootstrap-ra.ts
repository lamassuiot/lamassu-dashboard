import { allOf, inputValueMatches } from '../conditions';
import type { TourDefinition } from '../types';

export const CREATE_EST_BOOTSTRAP_RA_TOUR_ID = 'create-est-bootstrap-ra';
const LIST = '/registration-authorities';
const FORM = {
  route: '/registration-authorities/new',
  resumeAt: 'bootstrap-identity',
  matchesSearch: (search: URLSearchParams) => !search.get('raId'),
};
const SECTION_PADDING = 12;
const selected = (selector: string) => () => !!document.querySelector(`${selector}[data-selected="true"]`);

export const createEstBootstrapRaTour: TourDefinition = {
  id: CREATE_EST_BOOTSTRAP_RA_TOUR_ID,
  title: 'Create an EST RA with bootstrap certificates',
  steps: [
    {
      id: 'bootstrap-intro', route: LIST,
      title: 'Create an EST Registration Authority',
      content: 'This guide configures EST enrollment using a device bootstrap certificate. You need a CA that issued the bootstrap certificates and an enrollment CA with a suitable issuance profile. Nothing is created until you submit the form.',
    },
    {
      id: 'bootstrap-open', route: LIST, target: '[data-tour="ra-create"]', placement: 'bottom', advanceOnClick: true,
      title: 'Start a new RA', content: 'Click Create New RA to open the configuration form.',
    },
    {
      id: 'bootstrap-identity', ...FORM, target: '#identity', spotlightPadding: SECTION_PADDING, placement: 'bottom', interactive: true,
      isComplete: allOf(inputValueMatches('#raName', value => !!value.trim()), inputValueMatches('#raId', value => !!value.trim())),
      pendingHint: 'Enter a name and ID to continue.',
      title: 'Name the RA', content: 'Enter a name and check the ID generated from it. The ID is used in EST endpoint URLs and cannot be changed after creation.',
    },
    {
      id: 'bootstrap-protocol', ...FORM, target: '#protocol', spotlightPadding: SECTION_PADDING, placement: 'bottom', interactive: true,
      isComplete: () => !!document.querySelector('#protocol-EST_RFC7030[data-state="checked"]'),
      pendingHint: 'Select EST to continue.',
      title: 'Use EST', content: 'EST (RFC 7030) is selected by default. Devices use this protocol to enroll and renew certificates.',
    },
    {
      id: 'bootstrap-issuer', ...FORM, target: '[data-tour="ra-enrollment-ca"]', spotlightPadding: SECTION_PADDING, placement: 'bottom', interactive: true,
      isComplete: selected('[data-tour="ra-enrollment-ca"]'), pendingHint: 'Select an enrollment CA to continue.',
      title: 'Choose the enrollment CA', content: 'Select the CA that will sign the new device certificates. This can be different from the CA that issued the bootstrap certificates.',
    },
    {
      id: 'bootstrap-profile', ...FORM, target: '[data-tour="ra-issuance-profile"]', spotlightPadding: SECTION_PADDING, placement: 'bottom', interactive: true,
      title: 'Choose an issuance profile', content: 'Select a suitable profile for device certificates. The CA default works if the selected CA has one; otherwise choose an existing profile or configure a custom one.',
    },
    {
      id: 'bootstrap-client-auth', ...FORM, target: '[data-tour="enrollment-client-certificate-toggle"]', spotlightPadding: SECTION_PADDING, placement: 'left', interactive: true, allowPageInteraction: true,
      isComplete: () => document.querySelector('#enrollment-client-certificate')?.getAttribute('data-state') === 'checked' && document.querySelector('#enrollment-webhook')?.getAttribute('data-state') === 'unchecked',
      pendingHint: 'Enable client certificate authentication and disable the webhook to continue.',
      title: 'Require a bootstrap certificate', content: 'Enable Require client certificate and leave the external webhook off for this guide. Each device authenticates its first enrollment request with its existing bootstrap certificate.',
    },
    {
      id: 'bootstrap-trust', ...FORM, target: '[data-tour="enrollment-validation-cas"]', spotlightPadding: SECTION_PADDING, placement: 'bottom', interactive: true,
      isComplete: selected('[data-tour="enrollment-validation-cas"]'), pendingHint: 'Add a validation CA to continue.',
      title: 'Trust the bootstrap CA', content: 'Add the CA used to validate the devices’ bootstrap certificates. Choose a CA that establishes trust in those certificates; it need not be the enrollment CA.',
    },
    {
      id: 'bootstrap-validation', ...FORM, target: '#enrollment-client-certificate-settings', spotlightPadding: SECTION_PADDING, placement: 'left', interactive: true,
      title: 'Review certificate validation', content: 'Review the chain depth, expiry and revocation settings for bootstrap certificates. A chain validation level of -1 checks the full chain; only relax validation when your deployment requires it.',
    },
    {
      id: 'bootstrap-submit', ...FORM, target: '[data-tour="ra-submit"]', spotlightPadding: SECTION_PADDING, tooltipAnchor: '[data-tour="ra-submit"] button[type="submit"]', placement: 'top', advanceOnRoute: LIST, advanceOnRouteState: 'raCreated', allowPageInteraction: true,
      pendingHint: 'The guide continues after the RA is created.',
      title: 'Create the RA', content: 'Review the remaining device, re-enrollment and distribution settings. Resolve any form errors, then click Create RA. The form saves only when you submit it.',
    },
    {
      id: 'bootstrap-done', route: LIST, disableBack: true,
      title: 'Registration Authority created', content: 'The RA is ready for EST enrollment. Devices must present a bootstrap certificate trusted by the configured validation CA; review the RA’s EST options before enrolling them.',
    },
  ],
};
