import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router';
import { inputValueMatches } from './conditions';
import { TourOverlay, placeTooltip } from './TourOverlay';
import { TourProvider, hasCompletedTour, useAutoStartTour, useTour, useTourReveals } from './TourProvider';
import type { TourDefinition } from './types';

const flowTour: TourDefinition = {
  id: 'flow',
  title: 'Flow tour',
  steps: [
    { id: 'intro', route: '/a', title: 'Intro step', content: 'Welcome.' },
    { id: 'click', route: '/a', target: '[data-tour="go"]', advanceOnClick: true, title: 'Click step', content: 'Click Go.' },
    {
      id: 'value',
      route: '/b',
      target: '#name',
      interactive: true,
      isComplete: inputValueMatches('#name', value => value === 'ok'),
      pendingHint: 'Type ok.',
      title: 'Value step',
      content: 'Fill the input.',
    },
    { id: 'submit', route: '/b', target: '[data-tour="submit"]', advanceOnRoute: '/c', title: 'Submit step', content: 'Submit.' },
    { id: 'done', route: '/c', title: 'Done step', content: 'Finished.' },
  ],
};

function Location() {
  const { pathname, search } = useLocation();
  return <output data-testid="location">{pathname + search}</output>;
}

function Controls() {
  const { start } = useTour();
  return <button onClick={() => start('flow')}>Start flow</button>;
}

function PageA() {
  const navigate = useNavigate();
  return <button data-tour="go" onClick={() => navigate('/b')}>Go</button>;
}

function PageB() {
  const navigate = useNavigate();
  return (
    <>
      <input id="name" aria-label="Name" />
      <button data-tour="submit" onClick={() => navigate('/c')}>Submit</button>
      <button onClick={() => navigate('/b?record=42')}>Open record</button>
      <button onClick={() => navigate('/elsewhere')}>Wander off</button>
    </>
  );
}

function AutoStart() {
  useAutoStartTour('flow', true, 0);
  return null;
}

function renderTour(initialPath = '/elsewhere', extra?: React.ReactNode) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <TourProvider tours={[flowTour]}>
        <Controls />
        <Location />
        {extra}
        <Routes>
          <Route path="/a" element={<PageA />} />
          <Route path="/b" element={<PageB />} />
          <Route path="*" element={null} />
        </Routes>
        <TourOverlay />
      </TourProvider>
    </MemoryRouter>,
  );
}

const nextButton = () => screen.getByRole('button', { name: /next/i });

describe('TourProvider', () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => sessionStorage.clear());

  it('navigates to the route of the first step when started elsewhere', async () => {
    renderTour();
    fireEvent.click(screen.getByText('Start flow'));
    expect(await screen.findByRole('dialog', { name: 'Intro step' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/a');
  });

  it('follows a full multi-page flow: click, wait for a value, then wait for a redirect', async () => {
    renderTour();
    fireEvent.click(screen.getByText('Start flow'));
    fireEvent.click(await screen.findByRole('button', { name: /next/i }));

    // Clicking the spotlighted element advances; the app's own navigation moves to /b.
    await screen.findByRole('dialog', { name: 'Click step' });
    expect(screen.queryByRole('button', { name: /next/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Go'));
    await screen.findByRole('dialog', { name: 'Value step' });
    expect(screen.getByTestId('location')).toHaveTextContent('/b');

    // Next stays disabled until the input holds the expected value.
    expect(nextButton()).toBeDisabled();
    expect(screen.getByText('Type ok.')).toBeInTheDocument();
    fireEvent.input(screen.getByLabelText('Name'), { target: { value: 'nope' } });
    expect(nextButton()).toBeDisabled();
    fireEvent.input(screen.getByLabelText('Name'), { target: { value: 'ok' } });
    await waitFor(() => expect(nextButton()).toBeEnabled());
    fireEvent.click(nextButton());

    // Reaching the redirect target finishes the submit step.
    await screen.findByRole('dialog', { name: 'Submit step' });
    fireEvent.click(screen.getByText('Submit'));
    await screen.findByRole('dialog', { name: 'Done step' });

    fireEvent.click(screen.getByRole('button', { name: 'Finish' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(hasCompletedTour('flow')).toBe(true);
  });

  it('pauses when the user leaves the step page and resumes there', async () => {
    renderTour();
    fireEvent.click(screen.getByText('Start flow'));
    fireEvent.click(await screen.findByRole('button', { name: /next/i }));
    fireEvent.click(await screen.findByText('Go'));
    await screen.findByRole('dialog', { name: 'Value step' });

    fireEvent.click(screen.getByText('Wander off'));
    expect(await screen.findByText('Flow tour paused')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    expect(await screen.findByRole('dialog', { name: 'Value step' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/b');
  });

  it('resumes at the last URL of the step page, query string included', async () => {
    renderTour();
    fireEvent.click(screen.getByText('Start flow'));
    fireEvent.click(await screen.findByRole('button', { name: /next/i }));
    fireEvent.click(await screen.findByText('Go'));
    await screen.findByRole('dialog', { name: 'Value step' });
    fireEvent.click(screen.getByText('Open record'));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/b?record=42'));

    fireEvent.click(screen.getByText('Wander off'));
    fireEvent.click(await screen.findByRole('button', { name: 'Resume' }));
    expect(await screen.findByRole('dialog', { name: 'Value step' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/b?record=42');
  });

  it('focuses the tooltip of a step to read and closes the tour on Escape', async () => {
    renderTour();
    fireEvent.click(screen.getByText('Start flow'));
    const dialog = await screen.findByRole('dialog', { name: 'Intro step' });
    await waitFor(() => expect(dialog).toHaveFocus());
    fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true });
    expect(nextButton()).toHaveFocus();
    fireEvent.keyDown(nextButton(), { key: 'Tab' });
    expect(screen.getByRole('button', { name: 'Close tour' })).toHaveFocus();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(hasCompletedTour('flow')).toBe(false);
  });

  it('steps through the tour with the arrow keys, except while typing or when the step is not complete', async () => {
    renderTour();
    fireEvent.click(screen.getByText('Start flow'));
    const intro = await screen.findByRole('dialog', { name: 'Intro step' });
    fireEvent.keyDown(intro, { key: 'ArrowLeft' });
    expect(screen.getByRole('dialog', { name: 'Intro step' })).toBeInTheDocument();
    fireEvent.keyDown(intro, { key: 'ArrowRight', ctrlKey: true });
    expect(screen.getByRole('dialog', { name: 'Intro step' })).toBeInTheDocument();
    fireEvent.keyDown(intro, { key: 'ArrowRight' });
    await screen.findByRole('dialog', { name: 'Click step' });
    // Back works from the bare page too, since interactive steps keep the focus on the page.
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' });
    await screen.findByRole('dialog', { name: 'Intro step' });

    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    fireEvent.click(await screen.findByText('Go'));
    await screen.findByRole('dialog', { name: 'Value step' });
    const input = screen.getByLabelText('Name');
    // Arrows belong to the page's own widgets and the step is not complete yet.
    fireEvent.keyDown(input, { key: 'ArrowRight' });
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    expect(screen.getByRole('dialog', { name: 'Value step' })).toBeInTheDocument();
    fireEvent.input(input, { target: { value: 'ok' } });
    await waitFor(() => expect(nextButton()).toBeEnabled());
    fireEvent.keyDown(input, { key: 'ArrowRight' });
    expect(screen.getByRole('dialog', { name: 'Value step' })).toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    await screen.findByRole('dialog', { name: 'Submit step' });
  });

  it('keeps the completion badge when a repeat visit is skipped', async () => {
    localStorage.setItem('lamassu-tour-completed:flow', 'true');
    renderTour();
    fireEvent.click(screen.getByText('Start flow'));
    fireEvent.click(await screen.findByText('Skip tour'));
    expect(hasCompletedTour('flow')).toBe(true);
  });

  it('restores the active step after a reload', async () => {
    const first = renderTour();
    fireEvent.click(screen.getByText('Start flow'));
    fireEvent.click(await screen.findByRole('button', { name: /next/i }));
    await screen.findByRole('dialog', { name: 'Click step' });
    first.unmount();

    renderTour('/a');
    expect(await screen.findByRole('dialog', { name: 'Click step' })).toBeInTheDocument();
  });

  it('auto-starts a tour only until it has been ended once', async () => {
    const first = renderTour('/a', <AutoStart />);
    await screen.findByRole('dialog', { name: 'Intro step' });
    fireEvent.click(screen.getByRole('button', { name: 'Skip tour' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(hasCompletedTour('flow')).toBe(false);
    first.unmount();

    renderTour('/a', <AutoStart />);
    await act(() => new Promise(resolve => setTimeout(resolve, 20)));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('TourProvider captured data', () => {
  const memoTour: TourDefinition = {
    id: 'memo',
    title: 'Memo tour',
    steps: [
      {
        id: 'name',
        target: '#memo-name',
        interactive: true,
        capture: { name: () => document.querySelector<HTMLInputElement>('#memo-name')?.value },
        title: 'Name step',
        content: 'Type a name.',
      },
      {
        id: 'pick',
        target: data => `[data-item=${JSON.stringify(data.name)}]`,
        advanceOnClick: true,
        title: 'Pick step',
        content: data => `Click ${data.name}.`,
      },
      {
        id: 'wait',
        advanceWhen: () => !!document.querySelector('#memo-result'),
        title: 'Wait step',
        content: 'Waiting for the result.',
      },
      { id: 'end', title: 'End step', content: 'Done.' },
    ],
  };

  function MemoPage() {
    const { start } = useTour();
    const [result, setResult] = React.useState(false);
    return (
      <>
        <button onClick={() => start('memo')}>Start memo</button>
        <input id="memo-name" aria-label="Memo name" />
        <button data-item="alpha" onClick={() => undefined}>alpha</button>
        <button data-item="beta" onClick={() => setTimeout(() => setResult(true), 50)}>beta</button>
        {result && <p id="memo-result">result</p>}
      </>
    );
  }

  beforeEach(() => sessionStorage.clear());

  it('uses values captured by earlier steps and advances when the page shows a result', async () => {
    render(
      <MemoryRouter>
        <TourProvider tours={[memoTour]}>
          <MemoPage />
          <TourOverlay />
        </TourProvider>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByText('Start memo'));
    await screen.findByRole('dialog', { name: 'Name step' });
    fireEvent.input(screen.getByLabelText('Memo name'), { target: { value: 'beta' } });
    fireEvent.click(screen.getByRole('button', { name: /next/i }));

    expect(await screen.findByText('Click beta.')).toBeInTheDocument();
    fireEvent.click(screen.getByText('alpha'));
    expect(screen.getByRole('dialog', { name: 'Pick step' })).toBeInTheDocument();
    fireEvent.click(screen.getByText('beta'));

    await screen.findByRole('dialog', { name: 'Wait step' });
    expect(screen.queryByRole('button', { name: /next/i })).not.toBeInTheDocument();
    expect(await screen.findByRole('dialog', { name: 'End step' }, { timeout: 2000 })).toBeInTheDocument();
  });
});

describe('placeTooltip', () => {
  const viewport = { width: 1000, height: 800 };
  const tooltip = { width: 300, height: 200 };

  it('centers the tooltip when there is no target', () => {
    expect(placeTooltip(null, tooltip, 'bottom', viewport)).toEqual({ top: 300, left: 350 });
  });

  it('uses the preferred side when it fits', () => {
    const target = { top: 100, left: 400, width: 200, height: 50 };
    expect(placeTooltip(target, tooltip, 'bottom', viewport)).toEqual({ top: 162, left: 350 });
  });

  it('flips to the opposite side when the preferred one overflows', () => {
    const target = { top: 650, left: 400, width: 200, height: 50 };
    expect(placeTooltip(target, tooltip, 'bottom', viewport)).toEqual({ top: 438, left: 350 });
  });

  it('slides along the edge instead of flipping when only the cross axis overflows', () => {
    const target = { top: 100, left: 900, width: 80, height: 40 };
    expect(placeTooltip(target, tooltip, 'bottom', viewport)).toEqual({ top: 152, left: 688 });
  });

  it('keeps a centered control clickable when the tooltip cannot fit on any side', () => {
    const target = { top: 100, left: 20, width: 335, height: 100 };
    const position = placeTooltip(target, { width: 351, height: 120 }, 'left', { width: 375, height: 300 });
    expect(position.top).toBeGreaterThan(target.top + target.height / 2);
  });

  it('keeps the distance from the target but centers on the anchor', () => {
    const footer = { top: 500, left: 100, width: 800, height: 100 };
    const button = { top: 560, left: 700, width: 200, height: 40 };
    expect(placeTooltip(footer, tooltip, 'top', viewport, button)).toEqual({ top: 288, left: 650 });
  });
});

describe('route-gated tour steps', () => {
  it('only advances after navigation with the required success state', async () => {
    const gatedTour: TourDefinition = {
      id: 'gated', title: 'Gated', steps: [
        {
          id: 'submit-gated', route: '/form', title: 'Create item', content: 'Submit.', advanceOnRoute: '/list', advanceOnRouteState: 'created',
          capture: { itemId: state => (state as { itemId?: string } | null)?.itemId },
        },
        { id: 'created', route: '/list', title: 'Item created', content: data => `Item ${data.itemId} is ready.` },
      ],
    };
    function ControlsForGatedTour() {
      const { start } = useTour();
      const navigate = useNavigate();
      return <>
        <button onClick={() => start('gated')}>Start gated tour</button>
        <button onClick={() => navigate('/list')}>Leave without saving</button>
        <button onClick={() => navigate('/list', { state: { created: true, itemId: 'item-7' } })}>Save item</button>
      </>;
    }
    sessionStorage.clear();
    render(<MemoryRouter initialEntries={['/form']}><TourProvider tours={[gatedTour]}>
      <ControlsForGatedTour /><TourOverlay />
    </TourProvider></MemoryRouter>);
    fireEvent.click(screen.getByText('Start gated tour'));
    await screen.findByRole('dialog', { name: 'Create item' });
    fireEvent.click(screen.getByText('Leave without saving'));
    expect(await screen.findByText('Gated paused')).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Item created' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    await screen.findByRole('dialog', { name: 'Create item' });
    fireEvent.click(screen.getByText('Save item'));
    expect(await screen.findByRole('dialog', { name: 'Item created' })).toBeInTheDocument();
    // The redirect's navigation state is captured for the next steps.
    expect(screen.getByText('Item item-7 is ready.')).toBeInTheDocument();
    sessionStorage.clear();
  });

  it('does not take an old success entry of the history for a new submit', async () => {
    const gatedTour: TourDefinition = {
      id: 'gated', title: 'Gated', steps: [
        { id: 'submit-gated', route: '/form', title: 'Create item', content: 'Submit.', advanceOnRoute: '/list', advanceOnRouteState: 'created' },
        { id: 'created', route: '/list', title: 'Item created', content: 'Done.' },
      ],
    };
    function ControlsForGatedTour() {
      const { start } = useTour();
      const navigate = useNavigate();
      return <>
        <button onClick={() => start('gated')}>Start gated tour</button>
        <button onClick={() => navigate('/list', { state: { created: true } })}>Save item</button>
        <button onClick={() => navigate(-1)}>Go back</button>
      </>;
    }
    sessionStorage.clear();
    render(<MemoryRouter initialEntries={['/form']}><TourProvider tours={[gatedTour]}>
      <ControlsForGatedTour /><TourOverlay />
    </TourProvider></MemoryRouter>);
    fireEvent.click(screen.getByText('Start gated tour'));
    await screen.findByRole('dialog', { name: 'Create item' });
    fireEvent.click(screen.getByText('Save item'));
    await screen.findByRole('dialog', { name: 'Item created' });
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }));

    // Retake the guide from the list and go back to the list entry of the first, real creation.
    fireEvent.click(screen.getByText('Start gated tour'));
    await screen.findByRole('dialog', { name: 'Create item' });
    fireEvent.click(screen.getByText('Go back'));
    expect(await screen.findByText('Gated paused')).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Item created' })).not.toBeInTheDocument();
    sessionStorage.clear();
    localStorage.clear();
  });

  it('drops the success flag of a submit made while no tour was running', async () => {
    const gatedTour: TourDefinition = {
      id: 'gated', title: 'Gated', steps: [
        { id: 'submit-gated', route: '/form', title: 'Create item', content: 'Submit.', advanceOnRoute: '/list', advanceOnRouteState: 'created' },
        { id: 'created', route: '/list', title: 'Item created', content: 'Done.' },
      ],
    };
    function ControlsForGatedTour() {
      const { start } = useTour();
      const navigate = useNavigate();
      return <>
        <button onClick={() => start('gated')}>Start gated tour</button>
        <button onClick={() => navigate('/list', { state: { created: true } })}>Save item</button>
        <button onClick={() => navigate(-1)}>Go back</button>
        <button onClick={() => navigate(1)}>Go forward</button>
      </>;
    }
    sessionStorage.clear();
    render(<MemoryRouter initialEntries={['/form']}><TourProvider tours={[gatedTour]}>
      <ControlsForGatedTour /><Location /><TourOverlay />
    </TourProvider></MemoryRouter>);
    // A real creation without the guide, then the guide started from the form.
    fireEvent.click(screen.getByText('Save item'));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/list'));
    fireEvent.click(screen.getByText('Go back'));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/form'));
    fireEvent.click(screen.getByText('Start gated tour'));
    await screen.findByRole('dialog', { name: 'Create item' });

    // Returning to the entry of that creation is not a new submit.
    fireEvent.click(screen.getByText('Go forward'));
    expect(await screen.findByText('Gated paused')).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Item created' })).not.toBeInTheDocument();
    sessionStorage.clear();
    localStorage.clear();
  });
});

describe('Revealed UI', () => {
  const menuTour: TourDefinition = {
    id: 'menu',
    title: 'Menu tour',
    steps: [
      { id: 'intro', title: 'Intro step', content: 'Welcome.' },
      { id: 'menu', reveal: 'profile-menu', target: '[data-tour="menu"]', title: 'Menu step', content: 'This menu.' },
      { id: 'done', title: 'Done step', content: 'Finished.' },
    ],
  };

  function Menu() {
    const { start } = useTour();
    const revealed = useTourReveals('profile-menu');
    return (
      <>
        <button onClick={() => start('menu')}>Start menu</button>
        {revealed && <div data-tour="menu">Profile menu</div>}
      </>
    );
  }

  afterEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  it('keeps the named UI open only while its step is on screen', async () => {
    render(
      <MemoryRouter>
        <TourProvider tours={[menuTour]}>
          <Menu />
          <TourOverlay />
        </TourProvider>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByText('Start menu'));
    await screen.findByRole('dialog', { name: 'Intro step' });
    expect(screen.queryByText('Profile menu')).not.toBeInTheDocument();
    fireEvent.click(nextButton());
    await screen.findByRole('dialog', { name: 'Menu step' });
    expect(screen.getByText('Profile menu')).toBeInTheDocument();
    fireEvent.click(nextButton());
    await screen.findByRole('dialog', { name: 'Done step' });
    expect(screen.queryByText('Profile menu')).not.toBeInTheDocument();
  });
});

describe('Tour celebration', () => {
  const shortTour: TourDefinition = {
    id: 'short',
    title: 'Short tour',
    steps: [
      { id: 'first', title: 'First step', content: 'Start here.' },
      { id: 'complete', title: 'Tour Complete!', content: 'All done.' },
    ],
  };

  function StartShort() {
    const { start } = useTour();
    return <button onClick={() => start('short')}>Start short</button>;
  }

  function renderShortTour() {
    render(
      <MemoryRouter>
        <TourProvider tours={[shortTour]}>
          <StartShort />
          <TourOverlay />
        </TourProvider>
      </MemoryRouter>,
    );
  }

  beforeEach(() => {
    // happy-dom has no 2D canvas; a context whose methods do nothing lets the animation run.
    const context = new Proxy({}, { get: (target, key) => Reflect.get(target, key) ?? (() => undefined) });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    sessionStorage.clear();
    localStorage.clear();
  });

  it('throws confetti when the tour reaches its final step', async () => {
    renderShortTour();
    fireEvent.click(screen.getByText('Start short'));
    fireEvent.click(await screen.findByRole('button', { name: /next/i }));
    expect(await screen.findByRole('dialog', { name: 'Tour Complete!' })).toBeInTheDocument();
    expect(screen.getByTestId('tour-celebration')).toBeInTheDocument();
  });

  it('does not celebrate a tour closed before the end', async () => {
    renderShortTour();
    fireEvent.click(screen.getByText('Start short'));
    expect(await screen.findByRole('dialog', { name: 'First step' })).toBeInTheDocument();
    expect(screen.queryByTestId('tour-celebration')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close tour' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByTestId('tour-celebration')).not.toBeInTheDocument();
  });

  it('skips the animation when the user prefers reduced motion', async () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
    renderShortTour();
    fireEvent.click(screen.getByText('Start short'));
    fireEvent.click(await screen.findByRole('button', { name: /next/i }));
    await screen.findByRole('dialog', { name: 'Tour Complete!' });
    expect(screen.queryByTestId('tour-celebration')).not.toBeInTheDocument();
  });
});
