import { describe, expect, it } from 'vitest';
import { resolveTourValue, type TourData, type TourStep } from '../types';
import { TOURS } from './index';

// Tours find the real pages by `data-tour` markers, element IDs and a few data attributes. A renamed marker does
// not break any page test, yet leaves its tour stuck on a step; this test keeps both sides in sync. It reads the
// sources, so it cannot tell whether a render condition holds, nor which value an attribute bound to an expression
// takes. Steps that wait for the page therefore read markers the app sets itself (`data-selected`,
// `data-auth-mode`), not state that a UI library renders at runtime. The expression-bound values the guides rely on
// are checked by tests that render the real components: the method options in `method-steps.test.tsx`, the RA
// protocol and auth mode in the `ProtocolSection` and `EstAuthSettingsEditor` tests. `data-ca-actions` takes the
// CA ID from the guide's data.

const tourSources = import.meta.glob<string>('./*.ts', { query: '?raw', import: 'default', eager: true });
/** App sources by path. The tour folder is left out: its step lists quote every marker. */
const appFiles: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob<string>('/src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }))
    .filter(([path]) => !path.includes('/components/tour/') && !/\.test\.tsx?$/.test(path)),
);
const appSources = Object.values(appFiles);

const SAMPLE_DATA: TourData = { caId: 'ca-id', caName: 'CA name' };

/** Spotlight targets and tooltip anchors, as the tours compute them. */
const stepSelectors = (step: TourStep): string[] =>
  [step.target, step.tooltipAnchor].filter(value => value !== undefined).map(value => resolveTourValue(value, SAMPLE_DATA));

function runtimeSelectors(): string[] {
  return TOURS.flatMap(tour => tour.steps.flatMap(stepSelectors));
}

/** Selectors written as literals in a tour file, which also covers the page checks (`isComplete`, `advanceWhen`, ...). */
function literalSelectorsOf(source: string): string[] {
  return [
    ...Array.from(source.matchAll(/\[data-tour="([\w-]+)"\]/g), match => match[0]),
    ...Array.from(source.matchAll(/['"`](#[A-Za-z][\w-]*)['"`]/g), match => match[1]),
    ...Array.from(source.matchAll(/\[data-(?!tour\b)[\w-]+(?:="[^"]*")?/g), match => match[0]),
  ];
}

function literalSelectors(): string[] {
  return Object.values(tourSources).flatMap(literalSelectorsOf);
}

const unique = (values: string[]) => [...new Set(values)].sort();
const markersOf = (selectors: string[]) => unique(selectors.flatMap(selector => Array.from(selector.matchAll(/data-tour="([\w-]+)"/g), match => match[1])));
const idsOf = (selectors: string[]) => unique(selectors.flatMap(selector => Array.from(selector.matchAll(/#([A-Za-z][\w-]*)/g), match => match[1])));
/** Data attributes as `name` or `name="value"`. */
const attributesOf = (selectors: string[]) => unique(selectors.flatMap(selector => Array.from(selector.matchAll(/\[(data-(?!tour\b)[\w-]+(?:="[^"]*")?)/g), match => match[1])));

const selectors = [...runtimeSelectors(), ...literalSelectors()];
const markers = markersOf(selectors);
const ids = idsOf(selectors);
const attributes = attributesOf(selectors);

const quoted = (value: string) => [`"${value}"`, `'${value}'`];

/** Checks whether given sources render the names that tour selectors use. */
function renderedBy(sources: string[]) {
  // Shared form components compose their IDs and markers, e.g. `idPrefix="enrollment"` + `${idPrefix}-client-certificate`
  // + `${id}-toggle`. A name counts as rendered when it is such a prefix followed by template suffixes.
  const prefixes = unique(sources.flatMap(source => Array.from(source.matchAll(/idPrefix="([\w-]+)"/g), match => match[1])));
  const templateSuffixes = unique(sources.flatMap(source => Array.from(source.matchAll(/\$\{[\w.]+\}((?:-[a-z0-9]+)+)`/g), match => match[1])));
  const isSuffixChain = (rest: string): boolean =>
    rest === '' || templateSuffixes.some(suffix => rest.startsWith(suffix) && isSuffixChain(rest.slice(suffix.length)));
  const isComposed = (name: string) => prefixes.some(prefix => name.startsWith(prefix) && name !== prefix && isSuffixChain(name.slice(prefix.length)));
  return {
    marker: (marker: string) =>
      sources.some(source => source.includes('data-tour') && quoted(marker).some(value => source.includes(value))) || isComposed(marker),
    id: (id: string) => sources.some(source => quoted(id).some(value => source.includes(`id=${value}`))) || isComposed(id),
    attribute: (attribute: string) => {
      const [, name, value] = /^([\w-]+)(?:="(.*)")?$/.exec(attribute)!;
      if (value === undefined) return sources.some(source => source.includes(`${name}=`));
      if (sources.some(source => quoted(value).some(literal => source.includes(`${name}=${literal}`)))) return true;
      // Bound to an expression: only the binding can be checked here, not the value it takes.
      return sources.some(source => source.includes(`${name}={`));
    },
  };
}

/** The app file an import points to, for `@/` and relative imports. */
function resolveImport(from: string, specifier: string): string | undefined {
  let base: string;
  if (specifier.startsWith('@/')) base = '/src/' + specifier.slice(2);
  else if (specifier.startsWith('.')) base = new URL(specifier, `file://${from}`).pathname;
  else return undefined;
  return ['', '.tsx', '.ts', '/index.tsx', '/index.ts'].map(suffix => base + suffix).find(path => path in appFiles);
}

/** The sources a route renders: the layouts and page of the route and everything they import. */
function sourcesOfRoute(route: string): string[] {
  const segments = route.split('/').filter(Boolean);
  const entries = segments.map((_, index) => `/src/app/${segments.slice(0, index + 1).join('/')}/layout.tsx`);
  entries.unshift('/src/app/layout.tsx');
  entries.push(segments.length ? `/src/app/${segments.join('/')}/page.tsx` : '/src/app/page.tsx');
  const seen = new Set<string>();
  const pending = entries.filter(path => path in appFiles);
  while (pending.length) {
    const path = pending.pop()!;
    if (seen.has(path)) continue;
    seen.add(path);
    for (const match of appFiles[path].matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)['"]([^'"]+)['"]/g)) {
      const imported = resolveImport(path, match[1]);
      if (imported && !seen.has(imported)) pending.push(imported);
    }
  }
  return [...seen].map(path => appFiles[path]);
}

const rendered = renderedBy(appSources);

const placedSteps = TOURS.flatMap(tour => tour.steps
  .filter(step => step.route && stepSelectors(step).length)
  .map(step => ({ name: `${tour.id} › ${step.id}`, route: step.route!, selectors: stepSelectors(step) })));

// The page checks name their selectors through constants, so they cannot be tied to one step. Each tour file is
// checked against the pages of its own tour (named after the file); the helper files against the pages of all tours.
const HELPER_FILES = ['./index.ts', './shared.ts'];
const routesOf = (tourIds: string[]) =>
  unique(TOURS.filter(tour => tourIds.includes(tour.id)).flatMap(tour => tour.steps.flatMap(step => (step.route ? [step.route] : []))));
const tourFiles = Object.entries(tourSources)
  .filter(([path]) => !path.endsWith('.test.ts'))
  .map(([path, source]) => {
    const tourIds = HELPER_FILES.includes(path) ? TOURS.map(tour => tour.id) : [path.replace(/^\.\/|\.ts$/g, '')];
    return { file: path.slice(2), routes: routesOf(tourIds), selectors: literalSelectorsOf(source) };
  });

describe('tour selectors', () => {
  it('finds the markers, IDs and attributes the tours rely on', () => {
    expect(markers.length).toBeGreaterThan(20);
    expect(ids.length).toBeGreaterThan(3);
    expect(attributes.length).toBeGreaterThan(0);
  });

  it.each(markers)('data-tour="%s" is rendered by a page', marker => {
    expect(rendered.marker(marker)).toBe(true);
  });

  it.each(ids)('#%s is rendered by a page', id => {
    expect(rendered.id(id)).toBe(true);
  });

  it.each(attributes)('%s is rendered by a page', attribute => {
    expect(rendered.attribute(attribute)).toBe(true);
  });

  // A marker that moves to an unrelated component still exists somewhere; the step needs it on its own page.
  it.each(placedSteps)('$name finds its target on $route', ({ route, selectors: stepTargets }) => {
    const sources = sourcesOfRoute(route);
    expect(sources.length).toBeGreaterThan(1);
    const onPage = renderedBy(sources);
    expect(markersOf(stepTargets).filter(marker => !onPage.marker(marker))).toEqual([]);
    expect(idsOf(stepTargets).filter(id => !onPage.id(id))).toEqual([]);
    expect(attributesOf(stepTargets).filter(attribute => !onPage.attribute(attribute))).toEqual([]);
  });

  it.each(tourFiles)('selectors of $file are rendered on the pages of its tour', ({ routes, selectors: literals }) => {
    // A file that is neither a helper nor named after its tour would have no pages to check against.
    expect(routes.length).toBeGreaterThan(0);
    const onPages = renderedBy(unique(routes.flatMap(sourcesOfRoute)));
    expect(markersOf(literals).filter(marker => !onPages.marker(marker))).toEqual([]);
    expect(idsOf(literals).filter(id => !onPages.id(id))).toEqual([]);
    expect(attributesOf(literals).filter(attribute => !onPages.attribute(attribute))).toEqual([]);
  });
});
