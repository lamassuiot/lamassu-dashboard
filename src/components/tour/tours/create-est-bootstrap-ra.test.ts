import { afterEach, describe, expect, it } from 'vitest';
import { createEstBootstrapRaTour } from './create-est-bootstrap-ra';

const step = (id: string) => {
  const match = createEstBootstrapRaTour.steps.find(item => item.id === id);
  if (!match) throw new Error(`Missing step: ${id}`);
  return match;
};

describe('EST bootstrap RA tour', () => {
  afterEach(() => { document.body.innerHTML = ''; });

  it('requires the enrollment CA and bootstrap validation CA separately', () => {
    document.body.innerHTML = '<div data-tour="ra-enrollment-ca" data-selected="false"></div><div data-tour="enrollment-validation-cas" data-selected="false"></div>';
    const issuer = document.querySelector('[data-tour="ra-enrollment-ca"]')!;
    const validation = document.querySelector('[data-tour="enrollment-validation-cas"]')!;
    expect(step('bootstrap-issuer').isComplete?.({})).toBe(false);
    expect(step('bootstrap-trust').isComplete?.({})).toBe(false);
    issuer.setAttribute('data-selected', 'true');
    expect(step('bootstrap-issuer').isComplete?.({})).toBe(true);
    expect(step('bootstrap-trust').isComplete?.({})).toBe(false);
    validation.setAttribute('data-selected', 'true');
    expect(step('bootstrap-trust').isComplete?.({})).toBe(true);
  });

  it('requires client certificate authentication without a webhook', () => {
    document.body.innerHTML = '<button id="enrollment-client-certificate" data-state="checked"></button><button id="enrollment-webhook" data-state="checked"></button>';
    expect(step('bootstrap-client-auth').isComplete?.({})).toBe(false);
    document.querySelector('#enrollment-webhook')!.setAttribute('data-state', 'unchecked');
    expect(step('bootstrap-client-auth').isComplete?.({})).toBe(true);
  });

  it('does not guide creation on the edit form or return to an already submitted form', () => {
    const matches = step('bootstrap-identity').matchesSearch!;
    expect(matches(new URLSearchParams(), {})).toBe(true);
    expect(matches(new URLSearchParams('raId=existing'), {})).toBe(false);
    expect(step('bootstrap-done').disableBack).toBe(true);
  });

  it('waits for the successful return to the RA list and permits fixing form errors', () => {
    expect(step('bootstrap-submit')).toMatchObject({ advanceOnRoute: '/registration-authorities', advanceOnRouteState: 'raCreated', allowPageInteraction: true });
  });
});
