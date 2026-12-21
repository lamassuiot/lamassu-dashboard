import type { TourDefinition, TourPlacement } from '../types';

export const HOME_TOUR_ID = 'home';

function dashboardSection(id: string, placement: TourPlacement) {
  return { id, route: '/', target: `[data-tour="${id}"]`, spotlightPadding: 12, placement };
}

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
      ...dashboardSection('ca-timeline', 'bottom'),
      title: 'CA Expiry Timeline',
      content: 'Shows when your Certification Authorities expire, so you can plan renewals and keep the PKI running. It is color-coded by crypto engine.',
    },
    {
      ...dashboardSection('device-chart', 'left'),
      title: 'Device Status Overview',
      content: 'Status distribution of your managed devices: active, expiring soon, needing renewal, and other conditions.',
    },
    {
      ...dashboardSection('summary-stats', 'top'),
      title: 'Summary Statistics',
      content: 'Key metrics of your PKI: certificates, Certification Authorities, Registration Authorities and devices. After the tour, click a metric to open its detailed view.',
    },
    {
      ...dashboardSection('navigation', 'right'),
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
