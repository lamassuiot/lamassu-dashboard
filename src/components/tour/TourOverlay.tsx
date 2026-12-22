'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, ChevronLeft, ChevronRight, MousePointerClick, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { TourCelebration } from './TourCelebration';
import { useTour } from './TourProvider';
import { isStepInteractive, resolveTourValue, type TourData, type TourPlacement, type TourStep } from './types';

const TOOLTIP_GAP = 12;
const VIEWPORT_MARGIN = 12;
const CONDITION_POLL_MS = 300;

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
  /** Computed border-radius of the target, so the spotlight hole has the element's exact shape. */
  borderRadius?: string;
}

const sameBox = (a: Box | null, b: Box | null) =>
  a === b || (!!a && !!b && a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height &&
    a.borderRadius === b.borderRadius);

const isTransparent = (color: string) => color === 'transparent' || /^rgba\(.*,\s*0\)$/.test(color);

/**
 * The hole around the target. Unrounded, so it lines up with the element's edges on fractional layouts.
 * With padding the corners grow too, so square sections get soft corners and pills stay pills. Without it,
 * a transparent border (e.g. buttons with `border-transparent`) is left out: it would show the page
 * background as a light rim around the element.
 */
function spotlightBox(rect: DOMRect, style: CSSStyleDeclaration, padding: number): Box {
  const radius = style.borderTopLeftRadius;
  if (padding) {
    return {
      top: rect.top - padding,
      left: rect.left - padding,
      width: rect.width + padding * 2,
      height: rect.height + padding * 2,
      borderRadius: `calc(${radius} + ${padding}px)`,
    };
  }
  const border = isTransparent(style.borderTopColor) ? Number.parseFloat(style.borderTopWidth) || 0 : 0;
  return {
    top: rect.top + border,
    left: rect.left + border,
    width: rect.width - border * 2,
    height: rect.height - border * 2,
    borderRadius: border ? `max(0px, calc(${radius} - ${border}px))` : style.borderRadius,
  };
}

/** Follows the target every frame, so the spotlight tracks scrolling, async rendering and layout shifts. */
function useTargetBox(selector: string | undefined, padding: number, stepKey: string, scrollIntoView = true): Box | null {
  const [box, setBox] = useState<Box | null>(null);

  useEffect(() => {
    setBox(null);
    if (!selector) return;
    let frame = 0;
    let last: Box | null = null;
    let scrolledIntoView = !scrollIntoView;

    const track = () => {
      const element = document.querySelector<HTMLElement>(selector);
      let next: Box | null = null;
      if (element) {
        if (!scrolledIntoView) {
          element.scrollIntoView?.({ block: 'center', inline: 'nearest', behavior: 'smooth' });
          scrolledIntoView = true;
        }
        const rect = element.getBoundingClientRect();
        if (rect.width > 0 || rect.height > 0) {
          next = spotlightBox(rect, getComputedStyle(element), padding);
        }
      }
      if (!sameBox(last, next)) {
        last = next;
        setBox(next);
      }
      frame = requestAnimationFrame(track);
    };

    track();
    return () => cancelAnimationFrame(frame);
  }, [selector, padding, stepKey, scrollIntoView]);

  return box;
}

/** Re-evaluates a page check as the user types and while async UI settles. Without a check it is true. */
function usePageCondition(check: ((data: TourData) => boolean) | undefined, data: TourData): boolean {
  const [isMet, setIsMet] = useState(!check);
  const dataRef = useRef(data);
  dataRef.current = data;

  useEffect(() => {
    if (!check) {
      setIsMet(true);
      return;
    }
    const evaluate = () => setIsMet(check(dataRef.current));
    evaluate();
    const interval = setInterval(evaluate, CONDITION_POLL_MS);
    document.addEventListener('input', evaluate, true);
    document.addEventListener('change', evaluate, true);
    return () => {
      clearInterval(interval);
      document.removeEventListener('input', evaluate, true);
      document.removeEventListener('change', evaluate, true);
    };
  }, [check]);

  return isMet;
}

function useViewportSize() {
  const [size, setSize] = useState({ width: window.innerWidth, height: window.innerHeight });
  useEffect(() => {
    const update = () => setSize({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return size;
}

const OPPOSITE: Record<TourPlacement, TourPlacement> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };

/**
 * Places the tooltip on one side of `target`. Along the other axis it is centered on `anchor`, which is the
 * target itself unless the step points the tooltip at a part of it (e.g. the submit button of a footer).
 */
function positionFor(placement: TourPlacement, target: Box, anchor: Box, tooltip: { width: number; height: number }) {
  const centeredLeft = anchor.left + anchor.width / 2 - tooltip.width / 2;
  const centeredTop = anchor.top + anchor.height / 2 - tooltip.height / 2;
  switch (placement) {
    case 'top':
      return { top: target.top - tooltip.height - TOOLTIP_GAP, left: centeredLeft };
    case 'bottom':
      return { top: target.top + target.height + TOOLTIP_GAP, left: centeredLeft };
    case 'left':
      return { top: centeredTop, left: target.left - tooltip.width - TOOLTIP_GAP };
    case 'right':
      return { top: centeredTop, left: target.left + target.width + TOOLTIP_GAP };
  }
}

/**
 * Tries the preferred side, then the opposite one, then the rest. A side is usable when the tooltip fits next
 * to the target; along the other axis it just slides to stay inside the viewport.
 */
export function placeTooltip(
  target: Box | null,
  tooltip: { width: number; height: number },
  preferred: TourPlacement,
  viewport: { width: number; height: number },
  anchor: Box | null = target,
) {
  const clampTop = (top: number) => Math.max(VIEWPORT_MARGIN, Math.min(top, viewport.height - tooltip.height - VIEWPORT_MARGIN));
  const clampLeft = (left: number) => Math.max(VIEWPORT_MARGIN, Math.min(left, viewport.width - tooltip.width - VIEWPORT_MARGIN));
  if (!target) {
    return { top: clampTop((viewport.height - tooltip.height) / 2), left: clampLeft((viewport.width - tooltip.width) / 2) };
  }
  const place = (placement: TourPlacement) => {
    const pos = positionFor(placement, target, anchor ?? target, tooltip);
    return placement === 'top' || placement === 'bottom'
      ? { top: pos.top, left: clampLeft(pos.left) }
      : { top: clampTop(pos.top), left: pos.left };
  };
  const fits = (pos: { top: number; left: number }) =>
    pos.top >= VIEWPORT_MARGIN && pos.left >= VIEWPORT_MARGIN &&
    pos.top + tooltip.height <= viewport.height - VIEWPORT_MARGIN &&
    pos.left + tooltip.width <= viewport.width - VIEWPORT_MARGIN;
  const candidates: TourPlacement[] = [preferred, OPPOSITE[preferred], ...(['bottom', 'right', 'top', 'left'] as const)];
  for (const placement of candidates) {
    const pos = place(placement);
    if (fits(pos)) return pos;
  }
  // On narrow screens a clamped side placement can cover the entire control.
  // Leave the middle of the target free by using the edge with more room.
  const above = target.top > viewport.height - target.top - target.height;
  return {
    top: above ? VIEWPORT_MARGIN : clampTop(viewport.height - tooltip.height - VIEWPORT_MARGIN),
    left: clampLeft(place('bottom').left),
  };
}

const BACKDROP_COLOR = 'rgb(0 0 0 / 0.7)';

/**
 * Darkens everything except the target. The dimming is one element with a huge shadow and the target's
 * border radius, so the hole has the element's exact shape; four transparent panels around it block clicks outside the target,
 * and the hole itself stays clickable only on interactive steps.
 */
function Spotlight({ box, hasTarget, interactive, allowPageInteraction }: Readonly<{ box: Box | null; hasTarget: boolean; interactive: boolean; allowPageInteraction: boolean }>) {
  if (!box) {
    // An interactive step whose element is not on screen (loading, progress or error states) blocks nothing.
    if (allowPageInteraction || (hasTarget && interactive)) return null;
    return <div className="fixed inset-0 z-40" style={{ backgroundColor: BACKDROP_COLOR }} aria-hidden />;
  }

  const top = Math.max(0, box.top);
  const left = Math.max(0, box.left);
  const bottom = box.top + box.height;
  const right = box.left + box.width;
  const blocker = 'fixed z-40';

  return (
    <div aria-hidden>
      {!allowPageInteraction && <>
        <div className={blocker} style={{ top: 0, left: 0, right: 0, height: top }} />
        <div className={blocker} style={{ top: bottom, left: 0, right: 0, bottom: 0 }} />
        <div className={blocker} style={{ top, left: 0, width: left, height: bottom - top }} />
        <div className={blocker} style={{ top, left: right, right: 0, height: bottom - top }} />
      </>}
      <div
        className={cn(
          'fixed z-40 transition-all duration-200 ease-out',
          interactive || allowPageInteraction ? 'pointer-events-none' : 'pointer-events-auto',
        )}
        style={{
          top: box.top,
          left: box.left,
          width: box.width,
          height: box.height,
          borderRadius: box.borderRadius,
          boxShadow: `0 0 0 9999px ${BACKDROP_COLOR}`,
        }}
      />
    </div>
  );
}

function StepHint({ step, isComplete }: Readonly<{ step: TourStep; isComplete: boolean }>) {
  if (step.advanceOnClick) {
    return (
      <p className="flex items-center gap-1.5 text-xs font-medium text-primary">
        <MousePointerClick className="h-3.5 w-3.5" /> Click the highlighted element to continue.
      </p>
    );
  }
  if (step.advanceOnRoute || step.advanceWhen) {
    return <p className="text-xs font-medium text-primary">{step.pendingHint ?? 'The guide continues automatically.'}</p>;
  }
  if (!step.isComplete) return null;
  if (isComplete) {
    return (
      <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
        <CheckCircle2 className="h-3.5 w-3.5" /> Done. You can continue.
      </p>
    );
  }
  return <p className="text-xs font-medium text-muted-foreground">{step.pendingHint ?? 'Complete this step to continue.'}</p>;
}

/** Renders the `==…==` parts of a step's text highlighted, so the step can stress its key idea. */
function TourText({ text }: Readonly<{ text: string }>) {
  const parts = text.split(/==(.+?)==/);
  return (
    <>
      {parts.map((part, index) => index % 2 === 1
        ? <mark key={`mark-${part}`} className="rounded-sm bg-primary/10 px-0.5 py-0.5 font-medium text-primary [box-decoration-break:clone]">{part}</mark>
        : part)}
    </>
  );
}

function TourStepView({ step, stepIndex, stepCount }: Readonly<{ step: TourStep; stepIndex: number; stepCount: number }>) {
  const { tour, availableTours, start, advanceFrom, back, end, data } = useTour();
  const viewport = useViewportSize();
  const target = step.target === undefined ? undefined : resolveTourValue(step.target, data);
  const content = resolveTourValue(step.content, data);
  const box = useTargetBox(target, step.spotlightPadding ?? 0, step.id);
  // Only the spotlighted target scrolls into view; the anchor just positions the tooltip.
  const anchor = step.tooltipAnchor === undefined ? undefined : resolveTourValue(step.tooltipAnchor, data);
  const anchorBox = useTargetBox(anchor, 0, step.id, false);
  const isComplete = usePageCondition(step.isComplete, data);
  const shouldAdvance = usePageCondition(step.advanceWhen, data) && !!step.advanceWhen;
  const interactive = isStepInteractive(step);

  useEffect(() => {
    if (shouldAdvance) advanceFrom(stepIndex);
  }, [shouldAdvance, stepIndex, advanceFrom]);
  const tooltipRef = useRef<HTMLDialogElement>(null);
  const [tooltipSize, setTooltipSize] = useState({ width: 420, height: 220 });

  useLayoutEffect(() => {
    const element = tooltipRef.current;
    if (!element) return;
    const measure = () => {
      const { width, height } = element.getBoundingClientRect();
      if (width && height) setTooltipSize(prev => (prev.width === width && prev.height === height ? prev : { width, height }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [step.id]);

  useEffect(() => {
    if (!step.advanceOnClick || !target) return;
    const onClick = (event: MouseEvent) => {
      const element = document.querySelector(target);
      // Let the app's own handler (usually a navigation) run before the step changes.
      if (element && event.target instanceof Node && element.contains(event.target)) setTimeout(() => advanceFrom(stepIndex), 0);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [step.advanceOnClick, target, stepIndex, advanceFrom]);

  // Keyboard and screen-reader users land on each new step. Steps where the user works on the page keep the
  // focus where it is, so typing into the form is not interrupted.
  useEffect(() => {
    if (!interactive && !step.allowPageInteraction) tooltipRef.current?.focus({ preventScroll: true });
  }, [step.id, interactive, step.allowPageInteraction]);

  // Escape inside the tooltip closes the tour. Only there: on the page, Escape belongs to menus and selects.
  useEffect(() => {
    const element = tooltipRef.current;
    if (!element) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Tab' && !interactive && !step.allowPageInteraction) {
        const buttons = element.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (event.shiftKey && (event.target === element || event.target === first)) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && event.target === last) {
          event.preventDefault();
          first.focus();
        }
      }
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      end();
    };
    element.addEventListener('keydown', onKeyDown);
    return () => element.removeEventListener('keydown', onKeyDown);
  }, [end, interactive, step.allowPageInteraction]);

  const position = placeTooltip(box, tooltipSize, step.placement ?? 'bottom', viewport, anchorBox ?? box);
  const isLast = stepIndex === stepCount - 1;
  const nextTour = isLast && tour?.nextTourId ? availableTours.get(tour.nextTourId) : undefined;
  const continueWithNextTour = () => {
    if (!nextTour) return;
    advanceFrom(stepIndex);
    start(nextTour.id, data);
  };
  const showNext = !step.advanceOnClick && !step.advanceOnRoute && !step.advanceWhen;
  const goNext = nextTour ? continueWithNextTour : () => advanceFrom(stepIndex);
  const canGoBack = stepIndex > 0 && !step.disableBack;
  const shortcutsRef = useRef({ next: undefined as (() => void) | undefined, back: undefined as (() => void) | undefined });
  shortcutsRef.current = { next: showNext && isComplete ? goNext : undefined, back: canGoBack ? back : undefined };

  // Arrow keys step through the tour. They only count while the focus is in the tooltip or on the bare page,
  // so arrows keep working inside inputs, selects, menus and any other widget of the page.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      const target = event.target;
      const onBarePage = target === document.body || target === document.documentElement;
      if (!onBarePage && !(target instanceof Node && tooltipRef.current?.contains(target))) return;
      const action = event.key === 'ArrowRight' ? shortcutsRef.current.next : shortcutsRef.current.back;
      if (!action) return;
      event.preventDefault();
      action();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);
  const titleId = `tour-step-${step.id}-title`;
  const contentId = `tour-step-${step.id}-content`;

  return (
    <>
      <Spotlight box={box} hasTarget={!!target} interactive={interactive} allowPageInteraction={!!step.allowPageInteraction} />
      {/* Non-modal: on interactive steps the user keeps working on the page. */}
      <dialog
        open
        ref={tooltipRef}
        aria-labelledby={titleId}
        aria-describedby={contentId}
        tabIndex={-1}
        data-tour-tooltip
        className="fixed inset-auto z-[45] m-0 w-[420px] max-w-[calc(100vw-24px)] max-h-[calc(100dvh-24px)] space-y-3 overflow-y-auto rounded-xl border bg-card p-4 text-card-foreground shadow-xl outline-none transition-[top,left] duration-200 ease-out"
        style={{ top: position.top, left: position.left, maxHeight: target && interactive ? '40dvh' : undefined }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Step {stepIndex + 1} of {stepCount}
            </p>
            <h2 id={titleId} className="text-sm font-semibold">{step.title}</h2>
          </div>
          <Button variant="ghost" size="icon-sm" onClick={end} aria-label="Close tour">
            <X />
          </Button>
        </div>
        <p id={contentId} className="text-sm text-muted-foreground"><TourText text={content} /></p>
        <div aria-live="polite">
          <StepHint step={step} isComplete={isComplete} />
        </div>
        <div className="h-1 w-full rounded-full bg-muted">
          <div className="h-1 rounded-full bg-primary transition-all duration-300" style={{ width: `${((stepIndex + 1) / stepCount) * 100}%` }} />
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-1">
            <Button variant="ghost" size="sm" onClick={back} disabled={!canGoBack} aria-keyshortcuts="ArrowLeft">
              <ChevronLeft /> Back
            </Button>
            {!isLast && (
              <Button variant="ghost" size="sm" onClick={end}>Skip tour</Button>
            )}
          </div>
          {showNext && (
            <div className="flex gap-1">
              {nextTour && (
                <Button variant="ghost" size="sm" onClick={() => advanceFrom(stepIndex)} disabled={!isComplete}>Finish</Button>
              )}
              <Button size="sm" onClick={goNext} disabled={!isComplete} aria-keyshortcuts="ArrowRight">
                {nextTour && <>{nextTour.title} <ChevronRight /></>}
                {!nextTour && (isLast ? 'Finish' : <>Next <ChevronRight /></>)}
              </Button>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}

function PausedTourNotice() {
  const { tour, resume, end } = useTour();
  return (
    <output
      className="fixed bottom-4 right-4 z-[45] w-[320px] max-w-[calc(100vw-32px)] space-y-3 rounded-xl border bg-card p-4 text-card-foreground shadow-xl"
    >
      <div className="space-y-0.5">
        <p className="text-sm font-semibold">{tour?.title} paused</p>
        <p className="text-xs text-muted-foreground">You left the page of the current step.</p>
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={end}>End tour</Button>
        <Button size="sm" onClick={resume}>Resume</Button>
      </div>
    </output>
  );
}

export function TourOverlay() {
  const { tour, step, stepIndex, status, celebrations } = useTour();
  let view: React.ReactNode = null;
  if (tour && step && status === 'paused') view = <PausedTourNotice />;
  else if (tour && step && status === 'active') {
    view = <TourStepView key={`${tour.id}:${step.id}`} step={step} stepIndex={stepIndex} stepCount={tour.steps.length} />;
  }
  const celebration = celebrations > 0 ? <TourCelebration key={celebrations} /> : null;
  if (!view && !celebration) return null;

  return createPortal(<>{view}{celebration}</>, document.body);
}
