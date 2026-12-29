import { useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';

import { UPLOAD_ACCEPT } from '@/features/logbook/api/log-files';
import { startPageLink } from '@/features/logbook/editor/page-link';
import { useLogContext } from '@/features/logbook/log/context';
import { uploadFiles } from '@/features/logbook/log/uploads';
import { ToastSource } from '@/features/logbook/types';
import { Icon } from '@/ui/molecules/icon';
import { cn } from '@/utils/css-class';

import type { IInsertMenuProps, INotifyPopoverProps, TToastSource } from '@/features/logbook/types';
import type { TIconName } from '@/ui/molecules/icon';

const ITEM = 'rounded-[10px] text-left text-primary-9 transition-colors hover:bg-fill-item-hover';
const MENU_ITEM = cn(ITEM, 'flex items-center gap-2.5 px-2.5 py-2');
const LABEL = 'px-2.5 pb-1 text-[11px] font-bold tracking-[0.06em] text-neutral-4 uppercase';
const TILE = 'grid size-[30px] flex-none place-items-center rounded-[9px] text-[10px]';
const TEXT = 'flex min-w-0 flex-1 flex-col';
const TITLE = 'truncate text-[14px] font-semibold';
const SUB = 'text-[12px] text-neutral-4';
const HEAD = 'flex items-center justify-between';

export function InsertMenu({ editor, onClose, onPicker, onNotice }: IInsertMenuProps) {
  const { project, logId } = useLogContext();
  const client = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const upload = (list: FileList | null): void => {
    onClose();
    void uploadFiles({ editor, logId, project, client, notify: onNotice }, list);
  };
  return (
    <>
      <div className={cn(LABEL, 'pt-2')}>From the platform</div>
      <button type="button" className={MENU_ITEM} onClick={onPicker}>
        <span className={cn(TILE, 'bg-primary-0 text-primary-6')}>
          <Icon name="link" size={16} />
        </span>
        <span className={TEXT}>
          <span className={TITLE}>Link entities</span>
          <span className={SUB}>Circuit, morphology, model, result and more</span>
        </span>
      </button>
      <div className={cn(LABEL, 'pt-2.5')}>This log</div>
      <button
        type="button"
        className={MENU_ITEM}
        onClick={() => {
          onClose();
          // After the popover hands focus back: `[[` at the caret opens the page list there.
          requestAnimationFrame(() => startPageLink(editor));
        }}
      >
        <span className={cn(TILE, 'bg-fill-2 text-primary-9')}>
          <Icon name="page" size={16} />
        </span>
        <span className={TEXT}>
          <span className={TITLE}>Link a page</span>
          <span className={SUB}>Or type [[ in the text</span>
        </span>
      </button>
      <div className={cn(LABEL, 'pt-2.5')}>From your computer</div>
      <input
        ref={input}
        type="file"
        accept={UPLOAD_ACCEPT}
        multiple
        hidden
        onChange={(event) => upload(event.target.files)}
      />
      <button type="button" className={MENU_ITEM} onClick={() => input.current?.click()}>
        <span className={cn(TILE, 'bg-scope-public-bg text-scope-public-fg')}>
          <Icon name="upload" size={16} />
        </span>
        <span className={TEXT}>
          <span className={TITLE}>Upload a file</span>
          <span className={SUB}>Picture, data, notebook, PDF, model, archive</span>
        </span>
      </button>
    </>
  );
}

function Switch({
  title,
  sub,
  checked,
  onChange,
}: {
  readonly title: string;
  readonly sub: string;
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
}) {
  return (
    <label className="-mx-2 flex cursor-pointer items-center gap-3 rounded-xl px-2 py-1.5 transition-colors hover:bg-fill-item-hover">
      <span className={TEXT}>
        <span className={TITLE}>{title}</span>
        <span className={SUB}>{sub}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-checked={checked}
        className="relative m-0 h-5 w-9 flex-none cursor-pointer appearance-none rounded-full bg-neutral-2 transition-colors after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-white after:shadow-[0_1px_2px_rgba(0,0,0,0.25)] after:transition-transform checked:bg-primary-6 checked:after:translate-x-4"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}

const SOURCES: readonly {
  readonly source: TToastSource;
  readonly icon: TIconName;
  readonly title: string;
  readonly sub: string;
}[] = [
  {
    source: ToastSource.All,
    icon: 'people',
    title: 'Every agent',
    sub: 'Anyone’s agent writing in this log',
  },
  { source: ToastSource.Mine, icon: 'person', title: 'Just mine', sub: 'Agents working as you' },
];

function SourceChoice({
  from,
  disabled,
  onChange,
}: {
  readonly from: TToastSource;
  readonly disabled: boolean;
  readonly onChange: (from: TToastSource) => void;
}) {
  return (
    <fieldset
      className="m-0 grid grid-cols-2 gap-2 border-0 p-0 transition-opacity disabled:opacity-45"
      disabled={disabled}
    >
      <legend className="sr-only">Messages from</legend>
      {SOURCES.map(({ source, icon, title, sub }) => (
        <label
          key={source}
          className={cn(
            'group relative flex flex-col gap-1.5 rounded-xl border border-transparent bg-fill-card p-2.5 transition-[background-color,border-color] has-checked:border-primary-4 has-checked:bg-primary-0 has-focus-visible:outline-2 has-focus-visible:outline-primary-4',
            disabled ? 'cursor-default' : 'cursor-pointer hover:bg-fill-card-hover'
          )}
        >
          <input
            type="radio"
            name="toast-source"
            className="sr-only"
            checked={from === source}
            onChange={() => onChange(source)}
          />
          <span className="flex items-center justify-between">
            <span className="relative grid size-7 place-items-center rounded-lg bg-white text-primary-9 shadow-block-btn">
              <Icon name={icon} size={15} />
              <span className="absolute -top-1 -right-1 grid size-3.5 place-items-center rounded-full bg-white text-primary-6 shadow-[0_0_0_1px_currentColor]">
                <Icon name="sparkle" size={9} stroke={2.6} />
              </span>
            </span>
            <span
              className={cn(
                'grid size-4 place-items-center rounded-full border border-neutral-2 bg-white text-white',
                from === source && 'border-primary-6 bg-primary-6'
              )}
            >
              <Icon name="check" size={10} stroke={3} />
            </span>
          </span>
          <span className="text-[13px] leading-tight font-bold text-primary-9">{title}</span>
          <span className="text-[11.5px] leading-snug text-neutral-4">{sub}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function NotifyPopover({ settings, onChange, onClose }: INotifyPopoverProps) {
  return (
    <div className="flex w-[340px] max-w-[calc(100vw-16px)] flex-col gap-3.5 p-[18px]">
      <div className={HEAD}>
        <strong className="text-[15px]">Notifications</strong>
        <button
          type="button"
          className="modal-close"
          aria-label="Close notification settings"
          onClick={onClose}
        >
          <Icon name="close" size={14} stroke={2.4} />
        </button>
      </div>
      <Switch
        title="Agent messages"
        sub="A short note at the bottom when an agent changes the text."
        checked={settings.toasts}
        onChange={(toasts) => onChange({ toasts })}
      />
      <SourceChoice
        from={settings.from}
        disabled={!settings.toasts}
        onChange={(from) => onChange({ from })}
      />
      <Switch
        title="Other pages"
        sub="A short note at the bottom when someone edits another page of this log."
        checked={settings.otherPages}
        onChange={(otherPages) => onChange({ otherPages })}
      />
      <Switch
        title="Highlight new text"
        sub="Tint text others just added, fading after a few seconds."
        checked={settings.highlights}
        onChange={(highlights) => onChange({ highlights })}
      />
      <Switch
        title="Names on cursors"
        sub="Show a name over a cursor while that person or agent types."
        checked={settings.flags}
        onChange={(flags) => onChange({ flags })}
      />
    </div>
  );
}
