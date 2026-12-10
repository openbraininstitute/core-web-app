import { isNil } from 'es-toolkit';
import { useEffect, useId, useRef, useState } from 'react';
import { match } from 'ts-pattern';

import { Icon } from '@/ui/molecules/icon';
import { cn } from '@/utils/css-class';

import type { ReactNode, RefObject } from 'react';
import type { TIconName } from '@/ui/molecules/icon';

const WORD = 'delete';

export interface IGoesWith {
  readonly icon: TIconName;
  readonly text: string;
}

export function typedOf(value: string): number {
  const typed = value.trim().toLowerCase();
  return WORD.startsWith(typed) ? typed.length : -1;
}

export interface IConfirmDeleteDialogProps {
  readonly title: string;
  readonly lead: string;
  readonly ticket?: ReactNode;
  readonly goes: readonly IGoesWith[];
  readonly button: string;
  readonly failedText: string;
  readonly onDelete: () => Promise<unknown>;
  readonly onClose: () => void;
  /** label above the list; the list is hidden when it is empty */
  readonly goesLabel?: string;
  readonly cancelText?: string;
  /** the red button works only after DELETE is typed */
  readonly requireTypedConfirm?: boolean;
  /** shown in place of the form when the delete was refused; only Close is offered */
  readonly refusal?: IDeleteRefusal | null;
  /** follows a failure's message */
  readonly retryHint?: string;
}

export interface IDeleteRefusal {
  readonly title: string;
  readonly lead: string;
  readonly reason: string;
}

function RefusalBody({ reason, onClose }: { reason: string; onClose: () => void }) {
  return (
    <div className="flex flex-col gap-5 px-6 pt-1 pb-6">
      <FailureNote text={reason} />
      <div className="flex items-center justify-end">
        <button
          type="button"
          className="h-11 rounded-full bg-fill-2 px-5 text-[14px] font-bold"
          onClick={onClose}
        >
          Close
        </button>
      </div>
    </div>
  );
}

function GoesList({ label, goes }: { label: string; goes: readonly IGoesWith[] }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="label-caps">{label}</span>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {goes.map(({ icon, text }) => (
          <li key={text} className="flex items-center gap-2.5 text-[13px] text-neutral-10">
            <span className="grid size-7 flex-none place-items-center rounded-full bg-white text-destructive shadow-block-btn">
              <Icon name={icon} size={13} stroke={2.2} />
            </span>
            {text}
          </li>
        ))}
      </ul>
    </div>
  );
}

function TypedConfirm({
  id,
  field,
  value,
  busy,
  onChange,
}: {
  id: string;
  field: RefObject<HTMLInputElement | null>;
  value: string;
  busy: boolean;
  onChange: (next: string) => void;
}) {
  const [shaking, setShaking] = useState(false);
  const typed = typedOf(value);
  const ready = typed === WORD.length;
  const type = (next: string): void => {
    if (typedOf(next) === -1 && typed !== -1) setShaking(true);
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-[13px] font-bold text-neutral-10">
        Type DELETE to confirm
      </label>
      <div
        className={cn(shaking && 'motion-safe:animate-shake')}
        onAnimationEnd={() => setShaking(false)}
      >
        <div
          className={cn(
            'flex h-11 items-center gap-2 rounded-[14px] border bg-white pr-2 pl-3.5 transition-[border-color,box-shadow] duration-150',
            match(typed)
              .with(-1, () => 'border-destructive/60 ring-3 ring-destructive/10')
              .with(WORD.length, () => 'border-destructive ring-3 ring-destructive/15')
              .otherwise(
                () =>
                  'border-block-border focus-within:border-primary-4 focus-within:ring-3 focus-within:ring-primary-1'
              )
          )}
        >
          <input
            ref={field}
            id={id}
            className="min-w-0 flex-1 border-0 bg-transparent text-[15px] text-primary-9 outline-none placeholder:text-neutral-4/70"
            value={value}
            placeholder="DELETE"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            disabled={busy}
            aria-invalid={typed === -1}
            onChange={(event) => type(event.target.value)}
          />
          <span
            className={cn(
              'grid size-7 flex-none place-items-center rounded-full transition-[background-color,color,transform] duration-200',
              ready
                ? 'scale-100 bg-destructive text-white'
                : 'scale-90 bg-transparent text-transparent'
            )}
            aria-hidden="true"
          >
            <Icon name="check" size={14} stroke={2.8} />
          </span>
        </div>
      </div>
    </div>
  );
}

function FailureNote({ text }: { text: string }) {
  return (
    <p
      className="flex items-start gap-2 rounded-xl bg-destructive/8 px-3 py-2.5 text-[13px] font-semibold text-destructive"
      role="alert"
    >
      <Icon name="info" size={15} stroke={2.2} />
      <span>{text}</span>
    </p>
  );
}

function DeleteActions({
  busy,
  ready,
  button,
  cancelText,
  onCancel,
}: {
  busy: boolean;
  ready: boolean;
  button: string;
  cancelText: string;
  onCancel: () => void;
}) {
  return (
    <div className="flex items-center justify-end gap-2">
      <button
        type="button"
        className="h-11 rounded-full bg-fill-2 px-5 text-[14px] font-bold disabled:opacity-50"
        disabled={busy}
        onClick={onCancel}
      >
        {cancelText}
      </button>
      <button
        type="submit"
        className="inline-flex h-11 items-center gap-2 rounded-full bg-destructive px-5 text-[14px] font-bold text-white shadow-red-btn transition-[opacity,transform,box-shadow] duration-150 enabled:hover:-translate-y-px disabled:cursor-not-allowed disabled:opacity-35 disabled:shadow-none"
        disabled={!ready || busy}
      >
        {busy ? (
          <span
            className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
            aria-hidden="true"
          />
        ) : (
          <Icon name="trash" size={15} stroke={2.2} />
        )}
        {busy ? 'Deleting…' : button}
      </button>
    </div>
  );
}

export function ConfirmDeleteDialog(props: IConfirmDeleteDialogProps) {
  const {
    onDelete,
    onClose,
    goesLabel = 'Goes with it',
    cancelText = 'Keep it',
    requireTypedConfirm = true,
    refusal,
    retryHint = 'Try again: a second try finishes what the first began.',
  } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const ids = useId();
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const ready = !requireTypedConfirm || typedOf(value) === WORD.length;

  // showModal() focuses the first button; move focus to the field after.
  useEffect(() => {
    dialog.current?.showModal();
    field.current?.focus();
  }, []);

  const close = (): void => {
    if (!busy) onClose();
  };
  const remove = (): void => {
    if (!ready || busy) return;
    setBusy(true);
    setFailed(null);
    onDelete()
      .then(onClose)
      .catch((error: unknown) => {
        setBusy(false);
        setFailed(error instanceof Error ? error.message : props.failedText);
      });
  };

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: a click on the backdrop closes; Escape is the dialog's own key
    <dialog
      ref={dialog}
      className="m-auto max-h-[calc(100dvh-24px)] w-[min(520px,calc(100vw-24px))] overflow-hidden rounded-[24px] border-0 bg-white p-0 text-primary-9 shadow-pop backdrop:bg-[rgba(4,21,48,0.45)] backdrop:backdrop-blur-[3px] open:animate-up"
      aria-labelledby={`${ids}-title`}
      aria-describedby={`${ids}-text`}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => event.target === event.currentTarget && close()}
    >
      <form
        className="scroll-thin max-h-[calc(100dvh-24px)] overflow-y-auto"
        onSubmit={(event) => {
          event.preventDefault();
          remove();
        }}
      >
        <div className="relative px-6 pt-6 pb-5">
          <button
            type="button"
            className="modal-close absolute top-4 right-4"
            aria-label="Close"
            disabled={busy}
            onClick={close}
          >
            <Icon name="close" size={14} stroke={2.4} />
          </button>
          <div className="flex items-start pr-10">
            <div className="flex min-w-0 flex-col gap-1">
              <h2 id={`${ids}-title`} className="text-[19px] leading-tight font-bold">
                {refusal?.title ?? props.title}
              </h2>
              <p id={`${ids}-text`} className="text-[13.5px] leading-snug text-neutral-4">
                {refusal?.lead ?? props.lead}
              </p>
            </div>
          </div>
        </div>

        {refusal ? (
          <RefusalBody reason={refusal.reason} onClose={close} />
        ) : (
          <div className="flex flex-col gap-5 px-6 pt-1 pb-6">
            {props.ticket}

            {props.goes.length > 0 && <GoesList label={goesLabel} goes={props.goes} />}

            {requireTypedConfirm && (
              <TypedConfirm
                id={`${ids}-word`}
                field={field}
                value={value}
                busy={busy}
                onChange={setValue}
              />
            )}

            {isNil(failed) ? null : (
              <FailureNote text={retryHint ? `${failed} ${retryHint}` : failed} />
            )}

            <DeleteActions
              busy={busy}
              ready={ready}
              button={props.button}
              cancelText={cancelText}
              onCancel={close}
            />
          </div>
        )}
      </form>
    </dialog>
  );
}
