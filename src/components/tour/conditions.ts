// Step completion checks read the live DOM, so tours stay decoupled from page state.

/** True once the region exists and none of its fields is flagged with aria-invalid. */
export const noInvalidFieldsIn = (selector: string) => (): boolean => {
  const region = document.querySelector(selector);
  return !!region && !region.querySelector('[aria-invalid="true"]');
};

/** True when the input matched by `selector` exists and its current value passes `test`. */
export const inputValueMatches = (selector: string, test: (value: string) => boolean) => (): boolean => {
  const input = document.querySelector<HTMLInputElement>(selector);
  return !!input && test(input.value);
};

/** True when the element matched by `selector` displays text that passes `test` (e.g. a select trigger's value). */
export const displayedTextMatches = (selector: string, test: (text: string) => boolean) => (): boolean => {
  const element = document.querySelector(selector);
  return !!element && test(element.textContent?.trim() ?? '');
};

/** True when the region matched by `selector` flags itself with `data-selected="true"` (e.g. a pair of CAs picked). */
export const markedSelected = (selector: string) => (): boolean => !!document.querySelector(`${selector}[data-selected="true"]`);

/** True when every check passes. */
export const allOf = (...checks: Array<() => boolean>) => (): boolean => checks.every(check => check());
