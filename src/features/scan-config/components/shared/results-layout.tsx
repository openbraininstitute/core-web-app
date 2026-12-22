import { RiArrowLeftLine } from '@remixicon/react';
import { Spin } from 'antd';
import { atom, useSetAtom } from 'jotai';
import { useReducedMotion } from 'motion/react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

import {
  PaneSideResizeHandle,
  SHUT_BAR_SIZE,
  useShuttingSplit,
} from '@/features/circuit-viewer/pane-resize-handle';
import { ChromeButton } from '@/features/scan-config/components/color-by/chrome-button';
import { BOX_CLASS } from '@/features/scan-config/components/shared/box-class';
import { useMediaQuery } from '@/hooks/use-media-query';
import { cn } from '@/utils/css-class';

import type { MouseEvent, ReactNode } from 'react';
import type { PaneShut } from '@/features/circuit-viewer/pane-resize-handle';

type Props = {
  left: ReactNode;
  middle: ReactNode;
  right: ReactNode;
  campaignId?: string;
  /** Beside the back arrow on the bar over an open side panel, such as a picker for which result is on show. */
  sidePanelBar?: ReactNode;
  /** After it: such as which report the statistics are of. */
  sidePanelReport?: ReactNode;
  /** False shuts the side panel. */
  hasSidePanel?: boolean;
};

/**
 * A panel the file on the right can open beside itself, such as a spike
 * report's statistics: `target` to portal it into. Opening it moves everything
 * left a page, so the file takes the place of the first column and the panel
 * comes in where the file was, under a bar whose back arrow shuts it.
 *
 * Whether it is open is the layout's, not the file's: picking another result
 * from the bar swaps the file underneath, and the panel stays up for the next.
 */
export type ResultsSidePanel = {
  target: HTMLElement | null;
  open: boolean;
  setOpen: (open: boolean) => void;
  /**
   * Which pane each split has shut, by the split's name: `file` for the
   * file's own panes, `panel` for the panel's, `columns` for the rule between
   * them. The layout's too, so a pick from the bar keeps them; closing the
   * panel opens them all again.
   */
  shuts: Readonly<Record<string, PaneShut>>;
  setShut: (split: string, shut: PaneShut) => void;
  /**
   * The strips the file and the panel shut into once the rule is dragged over
   * them, for each to put the bar naming its panes in, which opens it again.
   */
  fileStrip: HTMLElement | null;
  panelStrip: HTMLElement | null;
  openColumns: () => void;
  /**
   * While the columns slide, opening or closing: what is heavy to start - a 3D
   * scene, a plot - waits for the slide to end, so the main thread is free for it.
   */
  sliding: boolean;
};

const ResultsSidePanelContext = createContext<ResultsSidePanel | null>(null);

/** Whether a results side panel is up: the tabs rail above folds away for it. */
export const resultsSidePanelOpenAtom = atom(false);

/** The side panel of the results layout around the caller; null outside one. */
export function useResultsSidePanel(): ResultsSidePanel | null {
  return useContext(ResultsSidePanelContext);
}

// `translate`, not `transform`: the property the columns are moved by. `width`
// for the file, which takes back its own column's width as the panel goes.
const SLIDE = 'transition-[translate,opacity,width] duration-500 ease-in-out';
/** Its length, and a little over, after which a change of size moves things at once again. */
const SLIDE_MS = 550;
/** What drops under the bar, moved there in the slide's own time (`duration-500 ease-in-out`). */
const DROP = { id: 'results-drop', duration: 500, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' };

/** Room kept either side of the rule between the file and the panel. */
const MIN_SIDE_WIDTH = 320;
/**
 * A shut column's strip: its bar as far in as the panes' boxes were, a pixel
 * from the page's edge and 12 px from the rule, which the file's column ends a
 * grid gap (gap-1.25, 4.375 px at the app's 14 px rem) short of.
 */
const FILE_STRIP_WIDTH = 1 + SHUT_BAR_SIZE + (12 - 4.375);
const PANEL_STRIP_WIDTH = 12 + SHUT_BAR_SIZE + 1;
/** The strips' padding, as their panes' boxes have it. */
const FILE_STRIP_CLASS = 'pt-px pb-3 pl-px pr-[calc(12px-0.3125rem)]';
const PANEL_STRIP_CLASS = 'pt-px pb-3 pl-[12px] pr-px';
/**
 * What the bar takes, in px: less than the tabs rail's height, which folds away as
 * the bar comes up where the tabs were, so what it spans rises a little to meet it,
 * played as a move (DROP) rather than eased as a margin.
 */
const BAR_ROOM = 35.5;

/** Inside the two left columns' window, clear of its rounded edges as the configuration's are. */
const WINDOWED = 'mt-[calc(0.75rem+1px)] mb-6';

export function ResultsLayout({
  left,
  middle,
  right,
  campaignId,
  sidePanelBar,
  sidePanelReport,
  hasSidePanel = true,
}: Props) {
  const idBase = campaignId ? `scan-config-results-${campaignId}` : 'scan-config-results';
  const leftId = `${idBase}-left-column`;
  const middleId = `${idBase}-middle-column`;
  const rightId = `${idBase}-right-column`;

  const [target, setTarget] = useState<HTMLDivElement | null>(null);
  const [open, setOpenState] = useState(false);
  // Only the open and the close are eased. A change of size while open - the
  // assistant panel opening beside the results, a window drag - moves the
  // columns at once: eased, they trailed every resize by the slide's length.
  const [sliding, setSliding] = useState(false);
  const [shuts, setShuts] = useState<Readonly<Record<string, PaneShut>>>({});
  const [fileStrip, setFileStrip] = useState<HTMLDivElement | null>(null);
  const [panelStrip, setPanelStrip] = useState<HTMLDivElement | null>(null);
  const setOpen = useCallback((next: boolean) => {
    setSliding(true);
    setOpenState(next);
    // A panel opens with every pane up, whatever was shut when it closed.
    if (!next) setShuts({});
  }, []);
  if (open && !hasSidePanel) setOpen(false);
  // A drag reports on every move: only a change is a new state.
  const setShut = useCallback((split: string, shut: PaneShut) => {
    setShuts((previous) =>
      (previous[split] ?? null) === shut ? previous : { ...previous, [split]: shut }
    );
  }, []);
  const openColumns = useCallback(() => {
    setSliding(true);
    setShut('columns', null);
  }, [setShut]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: open restarts the timer for a slide begun mid-slide
  useEffect(() => {
    if (!sliding) return;
    const timer = setTimeout(() => setSliding(false), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [sliding, open]);
  const sidePanel = useMemo(
    () => ({
      target,
      open,
      setOpen,
      shuts,
      setShut,
      fileStrip,
      panelStrip,
      openColumns,
      sliding,
    }),
    [target, open, setOpen, shuts, setShut, fileStrip, panelStrip, openColumns, sliding]
  );
  const setPanelOpen = useSetAtom(resultsSidePanelOpenAtom);
  // Before paint, so the rail folds from the same frame as the columns slide.
  useLayoutEffect(() => {
    setPanelOpen(open);
    return () => setPanelOpen(false);
  }, [open, setPanelOpen]);

  // A page is the distance from the first column's start to the file's, which
  // is how far the columns move; `span` is the three columns' width. Offsets
  // and an element that never moves, so neither counts the move itself.
  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  const spanRef = useRef<HTMLDivElement>(null);
  const [{ page, span }, setGeometry] = useState({ page: 0, span: 0 });
  useLayoutEffect(() => {
    const leftColumn = leftRef.current;
    const rightColumn = rightRef.current;
    const spanned = spanRef.current;
    if (!leftColumn || !rightColumn || !spanned) return;
    const measure = () =>
      setGeometry({
        page: rightColumn.offsetLeft - leftColumn.offsetLeft,
        span: spanned.offsetWidth,
      });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(spanned);
    return () => observer.disconnect();
  }, []);

  // With the panel up the rule between it and the file sits mid-gap, where the
  // file's own column ends until it is dragged; `split` is the panel's share of
  // the span once it has been. While it follows the pointer nothing eases.
  const ownWidth = span - page;
  const gap = page - ownWidth;
  const [split, setSplit] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  // Dragged far over the file or the panel, the rule shuts it into a strip of
  // its panes' bars, and the other takes the room; a shut column keeps the
  // width it had, out of view, so nothing in it is squeezed.
  const columns = useShuttingSplit({
    chosen: split === null ? null : split * span,
    onChosenChange: (end) => setSplit(end === null ? null : end / span),
    shut: shuts.columns ?? null,
    onShutChange: (shut) => setShut('columns', shut),
    total: span,
    floors: [MIN_SIDE_WIDTH, MIN_SIDE_WIDTH],
    preferred: span - (ownWidth + gap / 2),
  });
  // Beside the file while it is up: the panel.
  const fileShut = open && columns.shut === 'start';
  const panelShut = open && columns.shut === 'end';
  const openRule = span - columns.size;
  // Where the file ends: past the span's end, with nothing beside it.
  const rule = !open
    ? span + gap / 2
    : fileShut
      ? FILE_STRIP_WIDTH + gap / 2
      : panelShut
        ? span - PANEL_STRIP_WIDTH
        : openRule;
  const panelUp = open && !panelShut;
  const slide = sliding && !dragging && SLIDE;

  const moved = { translate: open ? `${-page}px 0` : '0px 0' };
  // Open, what the bar spans drops below it. The bar rides up into the grid's
  // top padding, so the room it takes is little more than its own row.
  const contentTop = open ? BAR_ROOM : 0;
  // The drop is laid out at once and played as a move from where it was: eased
  // as a margin, it laid the file and the panel out again on every frame.
  const reduce = Boolean(useReducedMotion());
  const laidTop = useRef(contentTop);
  useLayoutEffect(() => {
    const from = laidTop.current - contentTop;
    laidTop.current = contentTop;
    const grid = spanRef.current?.parentElement;
    if (from === 0 || !grid || reduce) return;
    for (const element of grid.querySelectorAll<HTMLElement>(':scope > [data-results-drop]')) {
      // From wherever a drop still under way has got it to.
      const under = new DOMMatrix(getComputedStyle(element).transform).m42;
      for (const animation of element.getAnimations()) {
        if (animation.id === DROP.id) animation.cancel();
      }
      element.animate(
        [{ transform: `translateY(${from + under}px)` }, { transform: 'none' }],
        DROP
      );
    }
  }, [contentTop, reduce]);
  // The two left columns go out of view altogether.
  const away = open && 'opacity-0 pointer-events-none';

  const phone = useMediaQuery('(max-width: 767px)', false);
  if (phone)
    return (
      <PhoneResultsLayout
        left={left}
        middle={middle}
        right={right}
        sidePanel={sidePanel}
        setTarget={setTarget}
        sidePanelBar={sidePanelBar}
        sidePanelReport={sidePanelReport}
        ids={{ leftId, middleId, rightId }}
      />
    );

  // Every column is placed explicitly: the panel shares their grid cells, and
  // auto-placement would push them past it.
  return (
    <ResultsSidePanelContext.Provider value={sidePanel}>
      {/* The two left columns in one window, as the configuration's blocks and form are: its ring
          a pixel under the page's clip, its foot level with the views' boxes. It goes with them. */}
      <div
        aria-hidden
        style={moved}
        className={cn(BOX_CLASS, 'col-start-1 col-end-3 row-start-1 mt-px mb-3 ml-px', slide, away)}
      />
      <div
        ref={leftRef}
        id={leftId}
        inert={open || undefined}
        style={moved}
        className={cn(
          'col-start-1 row-start-1 border-r border-gray-200 pr-4 pl-3 secondary-scrollbar flex w-full min-h-0 flex-1 flex-col items-center overflow-y-auto overflow-x-hidden',
          WINDOWED,
          slide,
          away
        )}
      >
        {left}
      </div>
      <div
        id={middleId}
        data-testid="scan-config-results-files"
        inert={open || undefined}
        style={moved}
        className={cn(
          'col-start-2 row-start-1 relative secondary-scrollbar flex w-full min-h-0 flex-1 flex-col items-center overflow-y-auto overflow-x-hidden',
          WINDOWED,
          slide,
          away
        )}
      >
        {middle}
      </div>
      <div
        ref={rightRef}
        id={rightId}
        data-testid="scan-config-file-view"
        data-results-drop
        inert={fileShut || undefined}
        style={{
          // Shut, it waits off the span's start.
          translate: open ? `${-page - (fileShut ? openRule : 0)}px 0` : '0px 0',
          // Its own column's width until the rule is dragged, the panel up or
          // not, so there is nothing to ease and lay out again on every frame.
          width:
            open && (panelShut || split !== null) ? (fileShut ? openRule : rule) - gap / 2 : '100%',
          marginTop: contentTop,
        }}
        className={cn(
          'col-start-3 row-start-1 relative secondary-scrollbar flex w-full min-h-0 flex-1 flex-col items-center overflow-y-auto overflow-x-hidden',
          slide,
          fileShut && 'pointer-events-none opacity-0'
        )}
      >
        {right}
      </div>
      <div
        inert={!open || undefined}
        className={cn(
          // Up in the grid's top padding (pt-2), where the tabs were.
          'col-start-1 col-end-4 row-start-1 z-10 -mt-2 flex items-center gap-2 self-start justify-self-start pl-1 pb-3',
          slide,
          open ? 'opacity-100' : 'pointer-events-none -translate-y-2 opacity-0'
        )}
      >
        <ChromeButton label="Back to the results" onClick={() => setOpen(false)}>
          <RiArrowLeftLine className="size-4" />
        </ChromeButton>
        {sidePanelBar && <div className="flex min-w-0 items-center">{sidePanelBar}</div>}
        {sidePanelReport}
      </div>
      {/* the panel; closed or shut, it waits past the span's end */}
      <div
        inert={!panelUp || undefined}
        data-results-drop
        style={{
          width: span - (panelUp ? rule : openRule),
          translate: `${panelUp ? rule : span + gap / 2}px 0`,
          marginTop: contentTop,
        }}
        className={cn(
          // No rule: the space between the file and the panel, and the grab bar in it, part them.
          'relative col-start-1 col-end-4 row-start-1 min-h-0 min-w-0 justify-self-start',
          slide,
          !panelUp && 'pointer-events-none opacity-0'
        )}
      >
        <div ref={setTarget} data-results-side-panel className="peer h-full min-h-0 min-w-0" />
        {/* While the next file's panel is on its way, after a pick from the bar */}
        <div className="absolute inset-0 hidden items-center justify-center peer-empty:flex">
          <Spin />
        </div>
      </div>
      {/* The strips a column shuts into, where it portals the bar naming its panes. */}
      <div
        inert={!fileShut || undefined}
        data-results-drop
        style={{ width: FILE_STRIP_WIDTH, marginTop: contentTop }}
        className={cn(
          'relative col-start-1 col-end-4 row-start-1 min-h-0 justify-self-start',
          FILE_STRIP_CLASS,
          slide,
          !fileShut && 'pointer-events-none opacity-0'
        )}
      >
        <div ref={setFileStrip} className="flex h-full min-h-0 flex-col *:flex-1" />
      </div>
      <div
        inert={!panelShut || undefined}
        data-results-drop
        style={{ width: PANEL_STRIP_WIDTH, marginTop: contentTop }}
        className={cn(
          'relative col-start-1 col-end-4 row-start-1 min-h-0 justify-self-end',
          PANEL_STRIP_CLASS,
          slide,
          !panelShut && 'pointer-events-none opacity-0'
        )}
      >
        <div ref={setPanelStrip} className="flex h-full min-h-0 flex-col *:flex-1" />
      </div>
      {/* The rule's grab bar, on its own so it stays between whichever of the two is shut */}
      <div
        inert={!open || undefined}
        data-results-drop
        style={{ translate: `${rule}px 0`, marginTop: contentTop }}
        className={cn(
          'relative z-10 col-start-1 col-end-4 row-start-1 w-0 justify-self-start',
          slide,
          !open && 'pointer-events-none opacity-0'
        )}
      >
        <PaneSideResizeHandle
          containerRef={spanRef}
          minWidth={0}
          onResize={(left) => columns.onResize(span - left)}
          onDragChange={(next) => {
            setDragging(next);
            columns.onDragChange(next);
          }}
        />
      </div>
      <div
        ref={spanRef}
        aria-hidden
        className="pointer-events-none invisible col-start-1 col-end-4 row-start-1"
      />
    </ResultsSidePanelContext.Provider>
  );
}

const PHONE_STEPS = ['Simulations', 'Files', 'View'] as const;

/**
 * The results on a phone: one column at a time, the results, the files of the one tapped, then
 * the file tapped, with a switcher over them to go back and forth; each stays mounted, so a 3D view or a plot is
 * not drawn anew. A side panel (a spike report's statistics) opens over the whole screen, under a back arrow.
 */
function PhoneResultsLayout({
  left,
  middle,
  right,
  sidePanel,
  setTarget,
  sidePanelBar,
  sidePanelReport,
  ids,
}: {
  left: ReactNode;
  middle: ReactNode;
  right: ReactNode;
  sidePanel: ResultsSidePanel;
  setTarget: (element: HTMLDivElement | null) => void;
  sidePanelBar?: ReactNode;
  sidePanelReport?: ReactNode;
  ids: { leftId: string; middleId: string; rightId: string };
}) {
  const [step, setStep] = useState(0);
  // A tap on a result's card, or on a file, goes on to the next column (not its checkbox, which picks it to launch)
  const onTap = (pick: string, next: number) => (event: MouseEvent) => {
    const at = event.target as Element;
    if (at.closest('input, .ant-checkbox-wrapper, .ant-checkbox')) return;
    if (!at.closest(pick)) return;
    setTimeout(() => setStep(next), 0);
  };
  const pane = 'absolute inset-0 flex min-h-0 flex-col overflow-x-hidden overflow-y-auto';
  return (
    <ResultsSidePanelContext.Provider value={sidePanel}>
      <div className="col-span-full row-start-1 flex min-h-0 flex-col gap-2 px-1">
        <div className="border-neutral-2 flex shrink-0 gap-1 self-center rounded-full border bg-white p-1">
          {PHONE_STEPS.map((label, i) => (
            <button
              key={label}
              type="button"
              aria-pressed={i === step}
              onClick={() => setStep(i)}
              className={cn(
                'h-8 rounded-full px-4 text-[13px] font-semibold transition-colors',
                i === step ? 'bg-primary-9 text-white' : 'text-primary-9'
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="relative min-h-0 flex-1">
          <div
            id={ids.leftId}
            onClickCapture={onTap('[data-testid^="scan-config-coordinate-"]', 1)}
            className={cn(BOX_CLASS, pane, 'items-center px-3 py-3', step !== 0 && 'hidden')}
          >
            {left}
          </div>
          <div
            id={ids.middleId}
            data-testid="scan-config-results-files"
            onClickCapture={onTap('[data-testid^="task-io-file-item-"]', 2)}
            className={cn(BOX_CLASS, pane, 'items-center px-2 py-3', step !== 1 && 'hidden')}
          >
            {middle}
          </div>
          {/* the file: out of sight rather than out of the layout while another column shows, keeping its size */}
          <div
            id={ids.rightId}
            data-testid="scan-config-file-view"
            className={cn(pane, 'items-center', step !== 2 && 'pointer-events-none invisible')}
          >
            {right}
          </div>
        </div>
      </div>
      {typeof document !== 'undefined' &&
        createPortal(
          <div
            className={cn(
              'fixed inset-0 z-[65] flex flex-col bg-[#f5f7fa]',
              !sidePanel.open && 'hidden'
            )}
          >
            <div className="flex h-12 shrink-0 items-center gap-2 px-3">
              <ChromeButton label="Back to the results" onClick={() => sidePanel.setOpen(false)}>
                <RiArrowLeftLine className="size-4" />
              </ChromeButton>
              {/* which result and report, scrolling sideways rather than squeezed on a phone's width */}
              <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-2 overflow-x-auto [&>*]:shrink-0">
                {sidePanelBar}
                {sidePanelReport}
              </div>
            </div>
            <div className="relative min-h-0 flex-1 px-2 pb-2">
              <div
                ref={setTarget}
                data-results-side-panel
                className="peer h-full min-h-0 min-w-0"
              />
              <div className="absolute inset-0 hidden items-center justify-center peer-empty:flex">
                <Spin />
              </div>
            </div>
          </div>,
          document.body
        )}
    </ResultsSidePanelContext.Provider>
  );
}
