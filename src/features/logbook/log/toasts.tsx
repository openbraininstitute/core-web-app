import { isNil } from 'es-toolkit';
import {
  type ReactNode,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import { SettingsButton } from '@/features/logbook/board/rail';
import { worksFor } from '@/features/logbook/collaboration/actors';
import { AGENT_TOAST_MS } from '@/features/logbook/constants';
import { useNow } from '@/features/logbook/helpers';
import { PopoverAlign, PopoverSide, ToastSource } from '@/features/logbook/types';
import { Icon } from '@/ui/molecules/icon';
import { cn } from '@/utils/css-class';

import type {
  IActor,
  IAgentToastProps,
  INotifySettings,
  IPageEditToastProps,
  IToastCardProps,
} from '@/features/logbook/types';

const CARD =
  'pointer-events-auto relative flex w-full animate-up items-start gap-3 overflow-hidden rounded-[14px] bg-white p-3 pr-2 shadow-pop';
const TITLE = 'text-[14px] leading-5 font-semibold text-primary-9';
const TEXT =
  'mt-0.5 line-clamp-4 text-[13px] leading-[18px] text-neutral-4 select-text [overflow-wrap:anywhere]';
const ICON_BUTTON = 'logbook-icon-btn size-7 rounded-lg';

const agentNoteOn = (settings: INotifySettings, agent: IActor, userId: string): boolean =>
  settings.toasts && (settings.from !== ToastSource.Mine || worksFor(agent, userId));

export function ToastStack({
  narrow,
  children,
}: {
  readonly narrow: boolean;
  readonly children: ReactNode;
}) {
  return (
    <section
      aria-label="Notifications"
      className="pointer-events-none absolute right-4 bottom-4 z-30 flex w-[min(384px,calc(100%-32px))] flex-col gap-2 data-[narrow=true]:right-2 data-[narrow=true]:bottom-3 data-[narrow=true]:w-[min(384px,calc(100%-16px))]"
      data-narrow={narrow}
    >
      {children}
    </section>
  );
}

export function AgentToast({ feed, settings, me, onShow }: IAgentToastProps) {
  const toast = useSyncExternalStore(feed.subscribe, () => feed.snapshot().toast);
  const [goneAt, setGoneAt] = useState<number | null>(null);
  if (isNil(toast) || toast.at === goneAt) return null;
  return (
    <ToastCard
      actor={toast.actor}
      at={toast.at}
      summary={toast.summary}
      action="Show in page"
      muted={!agentNoteOn(settings, toast.actor, me.userId)}
      onAction={() => onShow(toast)}
      onDismiss={() => feed.dismissToast()}
      onGone={() => setGoneAt(toast.at)}
    />
  );
}

/** Someone else, a person or an agent, wrote in another page of the log: say so here, with the way to that page. */
export function PageEditToast({ edits, pages, settings, me, onOpen }: IPageEditToastProps) {
  const toast = useSyncExternalStore(edits.subscribe, () => edits.snapshot().toast);
  const page = pages.find((item) => item.id === toast?.pageId);
  const writer = toast?.actors.find((actor) => actor.agent) ?? toast?.actors[0];
  if (isNil(toast) || isNil(page) || isNil(writer)) return null;
  return (
    <ToastCard
      actor={writer}
      at={toast.receivedAt}
      summary={`Edited the page “${page.title}”.`}
      action="Open the page"
      muted={!settings.otherPages || (writer.agent && !agentNoteOn(settings, writer, me.userId))}
      onAction={() => onOpen(page)}
      onDismiss={() => edits.dismissToast()}
      onGone={() => edits.dismissToast()}
    />
  );
}

function ToastCard({
  actor,
  at,
  summary,
  action,
  muted,
  onAction,
  onDismiss,
  onGone,
}: IToastCardProps) {
  const now = useNow();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const gone = useEffectEvent(onGone);
  useEffect(() => {
    if (settingsOpen) return;
    const timer = setTimeout(gone, Math.max(0, at + AGENT_TOAST_MS - Date.now()));
    return () => clearTimeout(timer);
  }, [at, settingsOpen]);
  if (muted && !settingsOpen) return null;
  const ago = now - at < 5000 ? 'just now' : `${Math.round((now - at) / 1000)}s ago`;
  return (
    <div ref={card} className={CARD} role="status">
      <span
        className="grid size-8 flex-none place-items-center rounded-[10px] text-white"
        style={{ background: actor.colour }}
      >
        {actor.agent ? (
          <Icon name="sparkle" size={16} stroke={2.2} />
        ) : (
          <span className="text-[12px] leading-none font-bold">{actor.initials}</span>
        )}
      </span>
      <div className="min-w-0 flex-1 pt-1.5">
        <p className={cn(TITLE, 'flex items-baseline gap-1.5')}>
          <span className="truncate">{actor.name}</span>
          <span className="flex-none text-[12px] font-normal text-neutral-4">{ago}</span>
        </p>
        <p className={TEXT}>{summary}</p>
        <button
          type="button"
          className="mt-1.5 -ml-2.5 h-7 rounded-lg border-0 px-2.5 text-[12px] font-bold transition-colors hover:bg-fill-2"
          style={{ color: actor.colour, backgroundColor: 'transparent' }}
          onClick={onAction}
        >
          {action}
        </button>
      </div>
      <div className="flex flex-none items-center">
        <SettingsButton
          align={PopoverAlign.End}
          side={PopoverSide.Above}
          className={ICON_BUTTON}
          iconSize={14}
          anchor={card}
          onOpenChange={setSettingsOpen}
        />
        <button
          type="button"
          className={ICON_BUTTON}
          aria-label="Dismiss notification"
          title="Dismiss"
          onClick={onDismiss}
        >
          <Icon name="close" size={12} stroke={2.4} />
        </button>
      </div>
      {settingsOpen ? null : (
        <span
          key={at}
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-0.5 origin-left animate-drain opacity-60"
          style={{
            animationDuration: `${AGENT_TOAST_MS}ms`,
            animationDelay: `-${now - at}ms`,
            background: actor.colour,
          }}
        />
      )}
    </div>
  );
}
