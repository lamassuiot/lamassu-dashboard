import type { TourDefinition } from '../types';
import { createCaTour } from './create-ca';
import { homeTour } from './home';

export { CREATE_CA_TOUR_ID } from './create-ca';
export { HOME_TOUR_ID } from './home';

export const TOURS: readonly TourDefinition[] = [homeTour, createCaTour];
