import React from 'react';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { createDefaultRaFormValues, type RaProtocol } from '@/lib/ra-form';
import { markedSelected } from '@/components/tour/conditions';
import { ProtocolSection } from './ProtocolSection';
import type { RaFormDependencies } from './types';

const deps: RaFormDependencies = {
  cas: [],
  casById: new Map(),
  cryptoEngines: [],
  profiles: [],
  isLoading: false,
  error: null,
  reload: () => {},
};

function renderSection(protocol: RaProtocol) {
  const values = { ...createDefaultRaFormValues(0), protocol };
  return render(<ProtocolSection values={values} update={() => {}} issues={[]} touch={() => {}} deps={deps} />);
}

// The "Use EST" step of the guided RA setup waits for this marker.
const estSelected = markedSelected('[data-tour="ra-protocol"]');

describe('ProtocolSection', () => {
  it('marks EST as selected for the guided RA setup', () => {
    renderSection('EST_RFC7030');
    expect(estSelected()).toBe(true);
  });

  it('does not mark EST when another protocol is chosen', () => {
    renderSection('OTHER' as RaProtocol);
    expect(estSelected()).toBe(false);
  });
});
