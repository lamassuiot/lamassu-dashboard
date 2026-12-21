import type { TourDefinition } from '../types';

const RA_LIST = '/registration-authorities';

export const registrationAuthoritiesTour: TourDefinition = {
  id: 'registration-authorities',
  title: 'Registration Authorities overview',
  steps: [
    {
      id: 'ra-intro', route: RA_LIST,
      title: 'Registration Authorities',
      content: 'Registration Authorities define policies for device enrollment and certificate issuance. This tour introduces the controls on this page.',
    },
    {
      id: 'ra-create', route: RA_LIST, target: '[data-tour="ra-create"]',
      title: 'Create a Registration Authority',
      content: 'Start here to configure a new Registration Authority and its enrollment settings.',
    },
    {
      id: 'ra-name', route: RA_LIST, target: '#ra-name-filter',
      title: 'Find an authority',
      content: 'Filter Registration Authorities by name to find the one you need.',
    },
    {
      id: 'ra-ca', route: RA_LIST, target: '#ca-filter-button',
      title: 'Filter by CA',
      content: 'Find Registration Authorities that use a particular CA for enrollment or validation.',
    },
    {
      id: 'ra-finish', route: RA_LIST,
      title: 'Explore your authorities',
      content: 'Use the list to inspect and manage your Registration Authorities, their devices, and enrollment options.',
    },
  ],
};

function authorizationPage(page: string) {
  return { id: `security-${page}`, route: `/authz/${page}`, target: `[data-tour="authz-${page}"]` };
}

export const securityTour: TourDefinition = {
  id: 'security-authorization',
  title: 'Security and authorization overview',
  steps: [
    {
      ...authorizationPage('principals'),
      title: 'Principals',
      content: 'Principals represent identities used by the authorization system. Manage them here and assign policies to control access.',
    },
    {
      ...authorizationPage('policies'),
      title: 'Policies',
      content: 'Policies contain access control rules. Create and manage them here, then assign them to principals.',
    },
    {
      ...authorizationPage('test'),
      title: 'Test authorization',
      content: 'Use the authorization test to check rules, filters, capabilities, and HTTP routes for an identity.',
    },
    {
      id: 'security-finish', route: '/authz/test',
      title: 'Review access',
      content: 'Use principals, policies, and the authorization test together to manage and verify access.',
    },
  ],
};
