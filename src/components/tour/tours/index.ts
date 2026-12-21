import type { TourDefinition } from '../types';
import { createCaTour } from './create-ca';
import { homeTour } from './home';
import { crossSignCaTour } from './cross-sign-ca';
import { issueCertificateTour } from './issue-certificate';
import { createEstBootstrapRaTour } from './create-est-bootstrap-ra';

export { CREATE_CA_TOUR_ID } from './create-ca';
export { ISSUE_CERTIFICATE_TOUR_ID } from './issue-certificate';
export { CROSS_SIGN_CA_TOUR_ID } from './cross-sign-ca';
export { HOME_TOUR_ID } from './home';
export { CREATE_EST_BOOTSTRAP_RA_TOUR_ID } from './create-est-bootstrap-ra';

export const TOURS: readonly TourDefinition[] = [homeTour, createCaTour, issueCertificateTour, crossSignCaTour, createEstBootstrapRaTour];
