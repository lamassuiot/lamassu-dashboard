'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router';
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
  tour: TourDefinition | null;
  step: TourStep | null;
  stepIndex: number;
  /** Values captured by earlier steps. */
  data: TourData;
  status: TourStatus;
  start: (tourId: string) => void;
  /** Moves past `stepIndex`; ignored if the tour already left that step (e.g. a double click). */
  advanceFrom: (stepIndex: number) => void;
  back: () => void;
  /** Ends the tour, finished or skipped, and remembers it so it does not auto-start again. */
  end: () => void;
  /** Navigates back to the current step's page after the user wandered off. */
  resume: () => void;
}

const TourContext = createContext<TourContextValue | null>(null);

const normalizePath = (path: string) => (path.length > 1 ? path.replace(/\/+$/, '') : path);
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

function writeActiveTour(active: ActiveTour | null) {
  try {
    if (active) sessionStorage.setItem(ACTIVE_TOUR_KEY, JSON.stringify(active));
    else sessionStorage.removeItem(ACTIVE_TOUR_KEY);
  } catch {
    // Persistence is best effort; the tour still works for this page view.
  }
}

export function hasCompletedTour(tourId: string): boolean {
  try {
    return localStorage.getItem(COMPLETED_TOUR_KEY_PREFIX + tourId) === 'true';
  } catch {
    return false;
  }
}

function markTourCompleted(tourId: string) {
  try {
    localStorage.setItem(COMPLETED_TOUR_KEY_PREFIX + tourId, 'true');
  } catch {
    // Without storage the tour may auto-start again; harmless.
  }
}

interface TourProviderProps {
  tours: readonly TourDefinition[];
  children: React.ReactNode;
}

export function TourProvider({ tours, children }: Readonly<TourProviderProps>) {
  const router = useRouter();
  const { pathname, search, state: navigationState } = useLocation();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  const navigationStateRef = useRef<unknown>(navigationState);
  navigationStateRef.current = navigationState;

  const toursById = useMemo(() => new Map(tours.map(t => [t.id, t])), [tours]);
  const [active, setActive] = useState<ActiveTour | null>(readActiveTour);
  const activeRef = useRef(active);
  activeRef.current = active;

  const tour = active ? toursById.get(active.tourId) ?? null : null;
  const step = tour?.steps[active!.stepIndex] ?? null;

  useEffect(() => {
    writeActiveTour(step ? active : null);
  }, [active, step]);

  const goTo = useCallback((tourId: string, stepIndex: number, navigate: boolean, data: TourData) => {
    const definition = toursById.get(tourId);
    if (!definition) return;
    if (stepIndex >= definition.steps.length) {
      markTourCompleted(tourId);
      setActive(null);
      return;
    }
    const nextIndex = Math.max(0, stepIndex);
    setActive({ tourId, stepIndex: nextIndex, data });
    const route = definition.steps[nextIndex].route;
    if (navigate && route && !isSamePath(route, pathnameRef.current)) router.push(route);
  }, [toursById, router]);

  const start = useCallback((tourId: string) => goTo(tourId, 0, true, EMPTY_DATA), [goTo]);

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
    if (current && current.stepIndex > 0) goTo(current.tourId, current.stepIndex - 1, true, current.data);
  }, [goTo]);

  const end = useCallback(() => {
    const current = activeRef.current;
    if (current) markTourCompleted(current.tourId);
    setActive(null);
  }, []);

  const resume = useCallback(() => {
    const current = activeRef.current;
    const target = current?.resumeTo ?? step?.route;
    if (target) router.push(target);
  }, [router, step]);

  // Steps such as "submit the form" finish when the app redirects to a given page.
  useEffect(() => {
    if (active && step?.advanceOnRoute && isSamePath(pathname, step.advanceOnRoute) &&
      (!step.advanceOnRouteState || navigationState?.[step.advanceOnRouteState] === true)) {
      goTo(active.tourId, active.stepIndex + 1, false, captureFrom(active, navigationState));
    }
  }, [active, step, pathname, navigationState, goTo, captureFrom]);

  const offRoute = !!step?.route && !isSamePath(pathname, step.route);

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
    tour,
    step,
    stepIndex: active?.stepIndex ?? 0,
    data: active?.data ?? EMPTY_DATA,
    status,
    start,
    advanceFrom,
    back,
    end,
    resume,
  }), [tour, step, active, status, start, advanceFrom, back, end, resume]);

  return <TourContext.Provider value={value}>{children}</TourContext.Provider>;
}

export function useTour(): TourContextValue {
  const context = useContext(TourContext);
  if (!context) throw new Error('useTour must be used within a TourProvider');
  return context;
}

/** Starts `tourId` once per browser, after a short delay, unless it was already finished or another tour runs. */
export function useAutoStartTour(tourId: string, enabled: boolean, delayMs = 1500) {
  const { tour, start } = useTour();
  const isTourRunning = !!tour;

  useEffect(() => {
    if (!enabled || isTourRunning || hasCompletedTour(tourId)) return;
    const timer = setTimeout(() => start(tourId), delayMs);
    return () => clearTimeout(timer);
  }, [enabled, isTourRunning, tourId, start, delayMs]);
}
