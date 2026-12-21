import type { TourDefinition } from '../types';

export const registrationAuthoritiesTour: TourDefinition = {
  id: 'registration-authorities',
  title: 'Registration Authorities overview',
  steps: [
    {
      id: 'ra-intro', route: '/registration-authorities',
      title: 'Registration Authorities',
      content: 'Registration Authorities define policies for device enrollment and certificate issuance. This tour introduces the controls on this page.',
    },
    {
      id: 'ra-create', route: '/registration-authorities', target: '[data-tour="ra-create"]', placement: 'bottom',
      title: 'Create a Registration Authority',
      content: 'Start here to configure a new Registration Authority and its enrollment settings.',
    },
    {
      id: 'ra-name', route: '/registration-authorities', target: '#ra-name-filter', placement: 'bottom',
      title: 'Find an authority',
      content: 'Filter Registration Authorities by name to find the one you need.',
    },
    {
      id: 'ra-ca', route: '/registration-authorities', target: '#ca-filter-button', placement: 'bottom',
      title: 'Filter by CA',
      content: 'Find Registration Authorities that use a particular CA for enrollment or validation.',
    },
    {
      id: 'ra-finish', route: '/registration-authorities',
      title: 'Explore your authorities',
      content: 'Use the list to inspect and manage your Registration Authorities, their devices, and enrollment options.',
    },
  ],
};

export const securityTour: TourDefinition = {
  id: 'security-authorization',
  title: 'Security and authorization overview',
  steps: [
    {
      id: 'security-principals', route: '/authz/principals', target: '[data-tour="authz-principals"]', placement: 'bottom',
      title: 'Principals',
      content: 'Principals represent identities used by the authorization system. Manage them here and assign policies to control access.',
    },
    {
      id: 'security-policies', route: '/authz/policies', target: '[data-tour="authz-policies"]', placement: 'bottom',
      title: 'Policies',
      content: 'Policies contain access control rules. Create and manage them here, then assign them to principals.',
    },
    {
      id: 'security-test', route: '/authz/test', target: '[data-tour="authz-test"]', placement: 'bottom',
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
