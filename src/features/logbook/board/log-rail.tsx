import { LayoutGroup, motion, useReducedMotion } from 'motion/react';

import { SPRING_UNFOLD } from '@/constants/motion';
import { UnfoldTitle } from '@/features/logbook/elements/unfold-title';
import { RAIL_TAB_NAMES, RailTab, TitleClamp, TitleTag } from '@/features/logbook/types';
import { Icon } from '@/ui/molecules/icon';

import type { ILogRailProps, TRailTab } from '@/features/logbook/types';

const TABS: readonly TRailTab[] = [RailTab.Pages, RailTab.Artifacts, RailTab.History];

const SEGMENT =
  'h-[30px] flex-1 rounded-full bg-transparent px-2 text-[12px] font-bold tracking-[0.06em] text-neutral-4 uppercase aria-selected:bg-white aria-selected:text-primary-9 aria-selected:shadow-seg-on';

/**
 * The open log's rail, like a file tree beside an editor: its pages, its
 * artifacts and its history. Logs are picked on the home grid, not here.
 */
export function LogRail({
  log,
  tab,
  drawer,
  onTab,
  onSlot,
  onBack,
  onClose,
  children,
}: ILogRailProps) {
  const reduce = useReducedMotion();
  return (
    // The title unfolds in place: what is under it slides down with it (same LayoutGroup).
    <LayoutGroup>
      <div className="flex items-start gap-3">
        <button
          type="button"
          className="grid size-9 flex-none place-items-center rounded-full bg-white text-primary-9 shadow-back-btn"
          aria-label="All research logs"
          title="All research logs"
          onClick={onBack}
        >
          <Icon name="arrowLeft" size={15} />
        </button>
        <div className="min-w-0 flex-1 self-center">
          <UnfoldTitle
            as={TitleTag.H2}
            clamp={TitleClamp.TwoLines}
            text={log?.name ?? 'Research log'}
            className="m-0 text-[16px] leading-5 font-bold break-words"
          />
        </div>
        {drawer ? (
          <button
            type="button"
            className="logbook-icon-btn size-9 flex-none"
            aria-label="Close the panel"
            onClick={onClose}
          >
            <Icon name="close" size={14} stroke={2.4} />
          </button>
        ) : null}
      </div>
      <motion.div
        layout="position"
        transition={reduce ? { duration: 0 } : SPRING_UNFOLD}
        className="flex min-h-0 flex-1 flex-col gap-3"
      >
        <div
          className="flex gap-0.5 rounded-full bg-fill-2 p-0.5"
          role="tablist"
          aria-label="Log panel"
        >
          {TABS.map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              className={SEGMENT}
              aria-selected={tab === item}
              onClick={() => onTab(item)}
            >
              {RAIL_TAB_NAMES[item]}
            </button>
          ))}
        </div>
        {tab === RailTab.Pages ? (
          <nav
            className="scroll-thin -mr-2 flex min-h-0 flex-1 flex-col overflow-y-auto pr-2 pb-2 [scrollbar-gutter:stable]"
            aria-label="Pages"
          >
            {children}
          </nav>
        ) : null}
        {/* Kept mounted so the open page's portal target stays the same node across tab switches. */}
        <div
          ref={onSlot}
          className={
            tab === RailTab.Pages
              ? 'hidden'
              : 'peer -mx-3 flex min-h-0 flex-1 flex-col empty:hidden'
          }
        />
        {/* Until the open page fills the slot (loading, or it could not open), say so: CSS only. */}
        {tab === RailTab.Pages ? null : (
          <p className="m-0 hidden px-1 text-[13px] leading-normal text-neutral-4 peer-empty:block">
            {RAIL_TAB_NAMES[tab]} will show once the page is open.
          </p>
        )}
      </motion.div>
    </LayoutGroup>
  );
}
