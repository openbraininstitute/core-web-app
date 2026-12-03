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

import type {
  IActor,
  IAgentToastProps,
  INotifySettings,
  IPageEditToastProps,
  IToastCardProps,
} from '@/features/logbook/types';

const PILL =
  'pointer-events-auto flex w-full animate-up items-center gap-2.5 rounded-full py-1.5 pr-1.5 pl-3.5 text-[14px] text-white shadow-toast';
const ROUND_BUTTON =
  'grid size-7 flex-none place-items-center rounded-full border-0 text-white transition-colors bg-white/18 hover:bg-white/30 aria-expanded:bg-white/30';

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
      className="pointer-events-none absolute bottom-5 left-1/2 z-30 flex w-[min(560px,calc(100%-32px))] -translate-x-1/2 flex-col gap-2 data-[narrow=true]:bottom-3 data-[narrow=true]:w-[min(560px,calc(100%-16px))]"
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
      action="Show"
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
      summary={`edited the page “${page.title}”`}
      action="Open page"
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
  const pill = useRef<HTMLDivElement>(null);
  const gone = useEffectEvent(onGone);
  useEffect(() => {
    if (settingsOpen) return;
    const timer = setTimeout(gone, Math.max(0, at + AGENT_TOAST_MS - Date.now()));
    return () => clearTimeout(timer);
  }, [at, settingsOpen]);
  if (muted && !settingsOpen) return null;
  const ago = now - at < 5000 ? 'just now' : `${Math.round((now - at) / 1000)}s ago`;
  return (
    <div ref={pill} className={PILL} role="status" style={{ background: actor.colour }}>
      <Icon name={actor.agent ? 'sparkle' : 'person'} size={16} stroke={2.2} />
      <span className="flex min-w-0 flex-1 items-baseline gap-1" title={`${actor.name} ${summary}`}>
        <strong className="max-w-[45%] flex-none truncate">{actor.name}</strong>
        <strong className="min-w-0 truncate">{summary}</strong>
        <span className="flex-none opacity-85">· {ago}</span>
      </span>
      <button
        type="button"
        className="h-7 flex-none rounded-full border-0 px-3 text-[12px] font-bold"
        style={{ color: actor.colour, backgroundColor: 'white' }}
        onClick={onAction}
      >
        {action}
      </button>
      <SettingsButton
        align={PopoverAlign.Center}
        side={PopoverSide.Above}
        className={ROUND_BUTTON}
        iconSize={14}
        anchor={pill}
        onOpenChange={setSettingsOpen}
      />
      <button
        type="button"
        className={ROUND_BUTTON}
        aria-label="Dismiss notification"
        title="Dismiss"
        onClick={onDismiss}
      >
        <Icon name="close" size={12} stroke={2.4} />
      </button>
    </div>
  );
}
