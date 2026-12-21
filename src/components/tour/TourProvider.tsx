'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useRouter } from '@/lib/router';
import type { TourData, TourDefinition, TourStep } from './types';

const ACTIVE_TOUR_KEY = 'lamassu-active-tour';
const COMPLETED_TOUR_KEY_PREFIX = 'lamassu-tour-completed:';
/** A step whose route is briefly not current (e.g. mid-navigation) is not treated as paused yet. */
const PAUSE_GRACE_MS = 400;

interface ActiveTour {
  tourId: string;
  stepIndex: number;
  data: TourData;
  /** Last URL (with its query string) seen on the step's page, so Resume returns to the same record. */
  resumeTo?: string;
}

const EMPTY_DATA: TourData = {};

export type TourStatus = 'active' | 'navigating' | 'paused';

interface TourContextValue {
  availableTours: ReadonlyMap<string, TourDefinition>;
  tour: TourDefinition | null;
  step: TourStep | null;
  stepIndex: number;
  /** Values captured by earlier steps. */
  data: TourData;
  status: TourStatus;
  /** How many times a tour reached its final step since the page loaded; each one plays the celebration. */
  celebrations: number;
  /** Starts a tour from its first step, optionally with values handed over by a previous tour. */
  start: (tourId: string, data?: TourData) => void;
  /** Moves past `stepIndex`; ignored if the tour already left that step (e.g. a double click). */
  advanceFrom: (stepIndex: number) => void;
  back: () => void;
  /** Ends the tour, finished or skipped, and remembers it so it does not auto-start again. */
  end: () => void;
  /** Navigates back to the current step's page after the user wandered off. */
  resume: () => void;
}

const TourContext = createContext<TourContextValue | null>(null);

/** Drops trailing slashes, keeping the root path. */
function normalizePath(path: string): string {
  let end = path.length;
  while (end > 1 && path[end - 1] === '/') end--;
  return path.slice(0, end);
}
export const isSamePath = (a: string, b: string) => normalizePath(a) === normalizePath(b);

function readActiveTour(): ActiveTour | null {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(ACTIVE_TOUR_KEY) ?? 'null');
    if (typeof parsed?.tourId === 'string' && Number.isInteger(parsed?.stepIndex)) {
      const data = parsed.data && typeof parsed.data === 'object' ? parsed.data : EMPTY_DATA;
      const resumeTo = typeof parsed.resumeTo === 'string' ? parsed.resumeTo : undefined;
      return { tourId: parsed.tourId, stepIndex: parsed.stepIndex, data, resumeTo };
    }
  } catch {
    // Unavailable or corrupt storage: start without an active tour.
  }
  return null;
}

/** Form values live only in the page. A new mount must start at the corresponding form entry. */
function restorableTour(active: ActiveTour | null, tour: TourDefinition | null, step: TourStep | null) {
  if (!active || !tour || !step || step.resumeAt === false) return null;
  if (!step.resumeAt) return active;
  const stepIndex = tour.steps.findIndex(candidate => candidate.id === step.resumeAt);
  return stepIndex < 0 || stepIndex === active.stepIndex ? active : { ...active, stepIndex };
}

function writeActiveTour(active: ActiveTour | null) {
  try {
    if (active) sessionStorage.setItem(ACTIVE_TOUR_KEY, JSON.stringify(active));
    else sessionStorage.removeItem(ACTIVE_TOUR_KEY);
  } catch {
    // Persistence is best effort; the tour still works for this page view.
  }
}

function tourOutcome(tourId: string) {
  try {
    return localStorage.getItem(COMPLETED_TOUR_KEY_PREFIX + tourId);
  } catch {
    return null;
  }
}

export function hasCompletedTour(tourId: string): boolean {
  return tourOutcome(tourId) === 'true';
}

/** Forgets which tours were completed or skipped, so their badges clear and auto-start tours run again. */
export function resetTourProgress() {
  try {
    const keys = Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index));
    for (const key of keys) {
      if (key?.startsWith(COMPLETED_TOUR_KEY_PREFIX)) localStorage.removeItem(key);
    }
  } catch {
    // Storage unavailable: there is no saved progress to forget.
  }
}

function rememberTour(tourId: string, completed: boolean) {
  if (!completed && hasCompletedTour(tourId)) return;
  try {
    localStorage.setItem(COMPLETED_TOUR_KEY_PREFIX + tourId, completed ? 'true' : 'skipped');
  } catch {
    // Auto-start still runs at most once while the page is mounted.
  }
}

interface TourProviderProps {
  tours: readonly TourDefinition[];
  children: React.ReactNode;
}

/** The success flags of the navigation state that a tour step advances on (`advanceOnRouteState`). */
function successFlagsIn(state: unknown, flags: ReadonlySet<string>): string[] {
  if (!state || typeof state !== 'object') return [];
  return Object.entries(state).filter(([key, value]) => flags.has(key) && value === true).map(([key]) => key);
}

/** The navigation state without the given success flags; scroll is kept, since only the state changes. */
function withoutFlags(state: unknown, flags: readonly string[]): Record<string, unknown> {
  const entries = state && typeof state === 'object' ? Object.entries(state).filter(([key]) => !flags.includes(key)) : [];
  return { ...Object.fromEntries(entries), preserveScroll: true };
}

export function TourProvider({ tours, children }: Readonly<TourProviderProps>) {
  const router = useRouter();
  const navigate = useNavigate();
  const { pathname, search, state: navigationState } = useLocation();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  const navigationStateRef = useRef<unknown>(navigationState);
  navigationStateRef.current = navigationState;

  const toursById = useMemo(() => new Map(tours.map(t => [t.id, t])), [tours]);
  const successFlags = useMemo(
    () => new Set(tours.flatMap(t => t.steps.flatMap(s => (s.advanceOnRouteState ? [s.advanceOnRouteState] : [])))),
    [tours],
  );
  const [active, setActive] = useState<ActiveTour | null>(readActiveTour);
  const activeRef = useRef(active);
  activeRef.current = active;
  const [celebrations, setCelebrations] = useState(0);

  const tour = active ? toursById.get(active.tourId) ?? null : null;
  const step = tour?.steps[active!.stepIndex] ?? null;

  useEffect(() => {
    writeActiveTour(restorableTour(active, tour, step));
  }, [active, tour, step]);

  const goTo = useCallback((tourId: string, stepIndex: number, navigate: boolean, data: TourData) => {
    const definition = toursById.get(tourId);
    if (!definition) return;
    if (stepIndex >= definition.steps.length) {
      rememberTour(tourId, true);
      setActive(null);
      return;
    }
    const nextIndex = Math.max(0, stepIndex);
    setActive({ tourId, stepIndex: nextIndex, data });
    // Arriving at the final step ("Tour Complete!", "Certificate issued", ...) is the moment to celebrate.
    if (nextIndex > 0 && nextIndex === definition.steps.length - 1) setCelebrations(count => count + 1);
    const route = definition.steps[nextIndex].route;
    if (navigate && route && !isSamePath(route, pathnameRef.current)) router.push(route);
  }, [toursById, router]);

  const start = useCallback((tourId: string, data: TourData = EMPTY_DATA) => goTo(tourId, 0, true, data), [goTo]);

  /** Moving forward records what the step captures from the page and the navigation state. */
  const captureFrom = useCallback((current: ActiveTour, state: unknown): TourData => {
    const capture = toursById.get(current.tourId)?.steps[current.stepIndex]?.capture;
    if (!capture) return current.data;
    const captured: Record<string, string> = { ...current.data };
    for (const [key, read] of Object.entries(capture)) {
      const value = read(state);
      if (value !== undefined) captured[key] = value;
    }
    return captured;
  }, [toursById]);

  const advanceFrom = useCallback((stepIndex: number) => {
    const current = activeRef.current;
    if (!current || current.stepIndex !== stepIndex) return;
    goTo(current.tourId, stepIndex + 1, true, captureFrom(current, navigationStateRef.current));
  }, [goTo, captureFrom]);

  const back = useCallback(() => {
    const current = activeRef.current;
    if (current?.stepIndex && !step?.disableBack) goTo(current.tourId, current.stepIndex - 1, true, current.data);
  }, [goTo, step]);

  const end = useCallback(() => {
    const current = activeRef.current;
    if (current) rememberTour(current.tourId, false);
    setActive(null);
  }, []);

  const resume = useCallback(() => {
    const current = activeRef.current;
    const target = current?.resumeTo ?? step?.route;
    if (target) router.push(target);
  }, [router, step]);

  const matchesSearch = (candidate?: TourStep) =>
    !candidate?.matchesSearch || candidate.matchesSearch(new URLSearchParams(search), active?.data ?? EMPTY_DATA);
  const offRoute = !!step?.route && (!isSamePath(pathname, step.route) || !matchesSearch(step));
  const reachedDestination = !!active && !!step?.advanceOnRoute && isSamePath(pathname, step.advanceOnRoute) &&
    (!step.advanceOnRouteState || navigationState?.[step.advanceOnRouteState] === true) &&
    matchesSearch(tour?.steps[active.stepIndex + 1]);

  useEffect(() => {
    if (active && reachedDestination) {
      goTo(active.tourId, active.stepIndex + 1, false, captureFrom(active, navigationState));
    } else if (offRoute) {
      setActive(restorableTour(active, tour, step));
    }
  }, [active, tour, step, reachedDestination, offRoute, navigationState, goTo, captureFrom]);

  // A success flag stays in its history entry. Drop it as soon as the entry is shown, whether a tour advanced on it
  // or no tour was running, so returning to the entry later (e.g. from the back-button menu) cannot pass for another
  // successful submit. Runs after the effect above, which already read the flag.
  useEffect(() => {
    const flags = successFlagsIn(navigationState, successFlags);
    if (flags.length) navigate(pathname + search, { replace: true, state: withoutFlags(navigationState, flags) });
  }, [navigationState, successFlags, navigate, pathname, search]);

  // Pages such as certificate issuance need their query string (`?caId=`), so Resume returns to the full URL.
  const url = pathname + search;
  useEffect(() => {
    if (!active || !step?.route || offRoute || active.resumeTo === url) return;
    setActive({ ...active, resumeTo: url });
  }, [active, step, offRoute, url]);
  const [isPaused, setIsPaused] = useState(false);
  useEffect(() => {
    if (!offRoute) {
      setIsPaused(false);
      return;
    }
    const timer = setTimeout(() => setIsPaused(true), PAUSE_GRACE_MS);
    return () => clearTimeout(timer);
  }, [offRoute, step]);

  let status: TourStatus = 'active';
  if (offRoute) status = isPaused ? 'paused' : 'navigating';

  const value = useMemo<TourContextValue>(() => ({
    availableTours: toursById,
    tour,
    step,
    stepIndex: active?.stepIndex ?? 0,
    data: active?.data ?? EMPTY_DATA,
    status,
    celebrations,
    start,
    advanceFrom,
    back,
    end,
    resume,
  }), [toursById, tour, step, active, status, celebrations, start, advanceFrom, back, end, resume]);

  return <TourContext.Provider value={value}>{children}</TourContext.Provider>;
}

export function useTour(): TourContextValue {
  const context = useContext(TourContext);
  if (!context) throw new Error('useTour must be used within a TourProvider');
  return context;
}

/** Whether the step on screen asks the app to keep the named hidden UI (e.g. a menu) open. See `TourStep.reveal`. */
export function useTourReveals(name: string): boolean {
  const { step, status } = useTour();
  return status === 'active' && step?.reveal === name;
}

/** Starts `tourId` once per browser, after a short delay, unless it was already finished or another tour runs. */
export function useAutoStartTour(tourId: string, enabled: boolean, delayMs = 1500) {
  const { tour, start } = useTour();
  const seen = useRef<string | null>(null);

  useEffect(() => {
    if (tour?.id === tourId) seen.current = tourId;
    if (!enabled || tour || seen.current === tourId || tourOutcome(tourId)) return;
    const timer = setTimeout(() => start(tourId), delayMs);
    return () => clearTimeout(timer);
  }, [enabled, tour, tourId, start, delayMs]);
}
