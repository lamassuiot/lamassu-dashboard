import type { TourDefinition } from '../types';
import { createCaTour } from './create-ca';
import { homeTour } from './home';
import { registrationAuthoritiesTour, securityTour } from './chapters';
import { createEstBootstrapRaTour } from './create-est-bootstrap-ra';

export { CREATE_CA_TOUR_ID } from './create-ca';
export { HOME_TOUR_ID } from './home';
export { CREATE_EST_BOOTSTRAP_RA_TOUR_ID } from './create-est-bootstrap-ra';

export const TOURS: readonly TourDefinition[] = [homeTour, createCaTour, registrationAuthoritiesTour, securityTour, createEstBootstrapRaTour];
