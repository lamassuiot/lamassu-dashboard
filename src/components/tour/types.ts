export type TourPlacement = 'top' | 'bottom' | 'left' | 'right';

/** Values a tour remembers across steps and pages, such as the name the user gave to a new CA. */
export type TourData = Readonly<Record<string, string>>;

/** A value fixed in the definition, or computed from what the tour has remembered so far. */
export type TourValue<T> = T | ((data: TourData) => T);

export interface TourStep {
  id: string;
  title: string;
  /** Text of the step. Wrap the key idea in `==…==` to highlight it. */
  content: TourValue<string>;
  /** Pathname the step belongs to. Next/Previous navigate there; elsewhere the tour is shown as paused. */
  route?: string;
  /** Distinguish records and create/edit modes sharing the same pathname. */
  matchesSearch?: (search: URLSearchParams, data: TourData) => boolean;
  /** After the page unmounts, return to this step of a fresh form. False for transient results. */
  resumeAt?: string | false;
  /** The previous step is no longer available, e.g. after submitting a form. */
  disableBack?: boolean;
  /** CSS selector of the element to spotlight. Without it the step is shown centered. */
  target?: TourValue<string>;
  placement?: TourPlacement;
  /**
   * CSS selector of an element the tooltip is centered on along its placement edge (e.g. the submit button of a
   * footer). The distance is still measured from the target.
   */
  tooltipAnchor?: TourValue<string>;
  /**
   * Names normally hidden UI (e.g. `'profile-menu'`) that the app keeps open while the step is on screen, so the
   * step can spotlight it. The app reads it with `useTourReveals(name)`.
   */
  reveal?: string;
  /** Extra space (px) shown around the target. 0, the default, spotlights exactly the element. */
  spotlightPadding?: number;
  /**
   * Lets the user operate the spotlighted element. Implied by `advanceOnClick`, `advanceOnRoute` and
   * `advanceWhen`. While the target is missing (e.g. the page shows a progress or error state) nothing is blocked.
   */
  interactive?: boolean;
  /** Keep the rest of the page usable while highlighting the target (e.g. to correct form errors). */
  allowPageInteraction?: boolean;
  /** Clicking inside the target moves to the next step (e.g. a button that navigates). */
  advanceOnClick?: boolean;
  /** Reaching this pathname moves to the next step (e.g. the redirect after a successful submit). */
  advanceOnRoute?: string;
  /** Optional boolean navigation-state flag required before advancing on a route change. */
  advanceOnRouteState?: string;
  /** The tour moves to the next step as soon as this returns true (e.g. a result appears on the same page). */
  advanceWhen?: (data: TourData) => boolean;
  /** Next stays disabled until this returns true. Re-evaluated on input and periodically. */
  isComplete?: (data: TourData) => boolean;
  /** Shown while `isComplete` is false, or while waiting for `advanceOnRoute`/`advanceWhen`. */
  pendingHint?: string;
  /**
   * Values read when the user moves forward from this step, available to later steps. They are read while the
   * step's page is still rendered; on a step that advances by `advanceOnRoute`, after the redirect, with the
   * new page's navigation state (e.g. the ID of the item the form created).
   */
  capture?: Readonly<Record<string, (navigationState: unknown) => string | undefined>>;
}

export interface TourDefinition {
  id: string;
  title: string;
  steps: TourStep[];
  /**
   * Tour offered on the last step to carry on with (e.g. issuing a certificate after creating a CA). It starts
   * with the values this tour remembered.
   */
  nextTourId?: string;
}

export const isStepInteractive = (step: TourStep) =>
  !!(step.interactive || step.advanceOnClick || step.advanceOnRoute || step.advanceWhen);

export const resolveTourValue = <T,>(value: TourValue<T>, data: TourData): T =>
  typeof value === 'function' ? (value as (data: TourData) => T)(data) : value;
