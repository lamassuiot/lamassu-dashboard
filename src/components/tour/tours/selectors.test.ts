import { describe, expect, it } from 'vitest';
import { resolveTourValue, type TourData } from '../types';
import { TOURS } from './index';

// Tours find the real pages by `data-tour` markers, element IDs and a few data attributes. A renamed marker does
// not break any page test, yet leaves its tour stuck on a step; this test keeps both sides in sync.

const tourSources = import.meta.glob<string>('./*.ts', { query: '?raw', import: 'default', eager: true });
const appSources = Object.entries(import.meta.glob<string>('/src/**/*.tsx', { query: '?raw', import: 'default', eager: true }))
  .filter(([path]) => !path.includes('/components/tour/') && !/\.test\.tsx$/.test(path))
  .map(([, source]) => source);

const SAMPLE_DATA: TourData = { caId: 'ca-id', caName: 'CA name' };

/** Selectors of the spotlight targets and tooltip anchors, as the tours compute them. */
function runtimeSelectors(): string[] {
  return TOURS.flatMap(tour => tour.steps.flatMap(step => [step.target, step.tooltipAnchor]))
    .filter(value => value !== undefined)
    .map(value => resolveTourValue(value, SAMPLE_DATA));
}

/** Selectors written as literals in the tour files, which also covers the page checks (`isComplete`, ...). */
function literalSelectors(): string[] {
  return Object.values(tourSources).flatMap(source => [
    ...Array.from(source.matchAll(/\[data-tour="([\w-]+)"\]/g), match => match[0]),
    ...Array.from(source.matchAll(/['"`](#[A-Za-z][\w-]*)['"`]/g), match => match[1]),
  ]);
}

const selectors = [...runtimeSelectors(), ...literalSelectors()];
const unique = (values: string[]) => [...new Set(values)].sort();
const markers = unique(selectors.flatMap(selector => Array.from(selector.matchAll(/data-tour="([\w-]+)"/g), match => match[1])));
const ids = unique(selectors.flatMap(selector => Array.from(selector.matchAll(/#([A-Za-z][\w-]*)/g), match => match[1])));
const attributes = unique(selectors.flatMap(selector => Array.from(selector.matchAll(/\[(data-(?!tour\b)[\w-]+)/g), match => match[1])));

const quoted = (value: string) => [`"${value}"`, `'${value}'`];

// Shared form components compose their IDs and markers, e.g. `idPrefix="enrollment"` + `${idPrefix}-client-certificate`
// + `${id}-toggle`. A name counts as rendered when it is such a prefix followed by template suffixes.
const prefixes = unique(appSources.flatMap(source => Array.from(source.matchAll(/idPrefix="([\w-]+)"/g), match => match[1])));
const templateSuffixes = unique(appSources.flatMap(source => Array.from(source.matchAll(/\$\{[\w.]+\}((?:-[a-z0-9]+)+)`/g), match => match[1])));
const isSuffixChain = (rest: string): boolean =>
  rest === '' || templateSuffixes.some(suffix => rest.startsWith(suffix) && isSuffixChain(rest.slice(suffix.length)));
const isComposed = (name: string) => prefixes.some(prefix => name.startsWith(prefix) && name !== prefix && isSuffixChain(name.slice(prefix.length)));

describe('tour selectors', () => {
  it('finds the markers, IDs and attributes the tours rely on', () => {
    expect(markers.length).toBeGreaterThan(20);
    expect(ids.length).toBeGreaterThan(3);
    expect(attributes.length).toBeGreaterThan(0);
  });

  it.each(markers)('data-tour="%s" is rendered by a page', marker => {
    const literal = appSources.some(source => source.includes('data-tour') && quoted(marker).some(value => source.includes(value)));
    expect(literal || isComposed(marker)).toBe(true);
  });

  it.each(ids)('#%s is rendered by a page', id => {
    const literal = appSources.some(source => quoted(id).some(value => source.includes(`id=${value}`)));
    expect(literal || isComposed(id)).toBe(true);
  });

  it.each(attributes)('%s is rendered by a page', attribute => {
    expect(appSources.some(source => source.includes(`${attribute}=`))).toBe(true);
  });
});
