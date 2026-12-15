import type { TourDefinition } from '../types';

export const HOME_TOUR_ID = 'home';

/** Breathing room around dashboard cards; buttons are spotlighted exactly. */
const SECTION_PADDING = 12;

export const homeTour: TourDefinition = {
  id: HOME_TOUR_ID,
  title: 'Welcome tour',
  steps: [
    {
      id: 'welcome',
      route: '/',
      title: 'Welcome to Lamassu Dashboard',
      content: "This quick tour shows the key parts of your Lamassu PKI dashboard. Let's explore the main components together.",
    },
    {
      id: 'refresh-button',
      route: '/',
      target: '[data-tour="refresh-button"]',
      placement: 'bottom',
      title: 'Refresh Data',
      content: 'Refreshes all dashboard data with the latest information from your PKI infrastructure.',
    },
    {
      id: 'ca-timeline',
      route: '/',
      target: '[data-tour="ca-timeline"]',
      spotlightPadding: SECTION_PADDING,
      placement: 'bottom',
      title: 'CA Expiry Timeline',
      content: 'Shows when your Certification Authorities expire, so you can plan renewals and keep the PKI running. It is color-coded by crypto engine.',
    },
    {
      id: 'device-chart',
      route: '/',
      target: '[data-tour="device-chart"]',
      spotlightPadding: SECTION_PADDING,
      placement: 'left',
      title: 'Device Status Overview',
      content: 'Status distribution of your managed devices: active, expiring soon, needing renewal, and other conditions.',
    },
    {
      id: 'summary-stats',
      route: '/',
      target: '[data-tour="summary-stats"]',
      spotlightPadding: SECTION_PADDING,
      placement: 'top',
      title: 'Summary Statistics',
      content: 'Key metrics of your PKI: certificates, Certification Authorities, Registration Authorities and devices. Click any metric to open its detailed view.',
    },
    {
      id: 'navigation',
      route: '/',
      target: '[data-tour="navigation"]',
      spotlightPadding: SECTION_PADDING,
      placement: 'right',
      title: 'Navigation Menu',
      content: 'Use the menu to manage CAs, certificates, devices, and the rest of your PKI.',
    },
    {
      id: 'completion',
      route: '/',
      title: 'Tour Complete!',
      content: 'You are all set. Retake this tour from the Take Tour button on the home page. To create your first CA step by step, use Guided setup on the Certification Authorities page.',
    },
  ],
};
