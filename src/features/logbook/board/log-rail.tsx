import { isNil } from 'es-toolkit';
import { LayoutGroup, motion, useReducedMotion } from 'motion/react';

import { SPRING_UNFOLD } from '@/constants/motion';
import { IconTip } from '@/features/logbook/elements/icon-tip';
import { UnfoldTitle } from '@/features/logbook/elements/unfold-title';
import { moveFocus } from '@/features/logbook/helpers';
import { FocusAxis, RAIL_TAB_NAMES, RailTab, TitleClamp, TitleTag } from '@/features/logbook/types';
import { Icon } from '@/ui/molecules/icon';

import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { ILogRailProps } from '@/features/logbook/types';

const TABS = [
  { tab: RailTab.Pages, icon: 'pagesStack' },
  { tab: RailTab.Artifacts, icon: 'folderChart' },
  { tab: RailTab.Entities, icon: 'nodes' },
  { tab: RailTab.History, icon: 'history' },
] as const;

const TAB_CARD =
  'flex h-[54px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl bg-fill-card text-[12px] leading-4 font-semibold text-neutral-4 transition-colors duration-150 hover:bg-fill-card-hover aria-selected:bg-primary-0 aria-selected:font-bold aria-selected:text-primary-9 @max-[280px]/rail:h-10';

/** The open log's rail, like a file tree beside an editor. Logs are picked on the home grid, not here. */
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
  const tabKeys = (event: ReactKeyboardEvent<HTMLDivElement>): void => {
    const items = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')];
    const from = event.target;
    if (!(from instanceof HTMLElement)) return;
    const to = moveFocus({ items, from, key: event.key, axis: FocusAxis.Row });
    if (isNil(to)) return;
    event.preventDefault();
    onTab(TABS[items.indexOf(to)]?.tab ?? tab);
  };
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
        <div className="flex gap-1.5" role="tablist" aria-label="Log panel" onKeyDown={tabKeys}>
          {TABS.map((item) => (
            <IconTip key={item.tab} label={RAIL_TAB_NAMES[item.tab]}>
              <button
                type="button"
                role="tab"
                className={TAB_CARD}
                aria-label={RAIL_TAB_NAMES[item.tab]}
                aria-selected={tab === item.tab}
                tabIndex={tab === item.tab ? 0 : -1}
                onClick={() => onTab(item.tab)}
              >
                <Icon name={item.icon} size={18} stroke={1.8} />
                <span className="max-w-full truncate px-1 @max-[280px]/rail:hidden" data-tip-label>
                  {RAIL_TAB_NAMES[item.tab]}
                </span>
              </button>
            </IconTip>
          ))}
        </div>
        {tab === RailTab.Pages ? (
          <nav
            className="scroll-thin -mt-1.5 -mr-2 -ml-1.5 flex min-h-0 flex-1 flex-col overflow-y-auto pt-1.5 pr-2 pb-2 pl-1.5 [scrollbar-gutter:stable]"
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
