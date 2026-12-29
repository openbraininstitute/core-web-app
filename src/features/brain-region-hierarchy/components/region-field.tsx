import { CloseOutlined, LoadingOutlined, SearchOutlined } from '@ant-design/icons';
import { type KeyboardEventHandler, type Ref, type RefObject, useEffect, useId } from 'react';

import { CONTROL_TITLE, CONTROL_VALUE } from '@/features/brain-atlas-viewer/constants';
import {
  SELECTOR_TITLE,
  TreePlace,
  type TTreePlace,
} from '@/features/brain-region-hierarchy/constants';
import { Button } from '@/ui/molecules/button';
import { Input } from '@/ui/molecules/input';
import { cn } from '@/utils/css-class';

const FOCUS_KEY = '/';
const TITLE = 'Brain region';
const PLACEHOLDER = 'Find a brain region';

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

interface IRegionFieldProps {
  /** The whole field, for a panel to hang on. */
  ref?: Ref<HTMLLabelElement>;
  inputRef: RefObject<HTMLInputElement | null>;
  treeId: string;
  activeRowId?: string;
  value: string;
  place: TTreePlace;
  isInUse: boolean;
  isTravelling: boolean;
  className?: string;
  onType: (value: string) => void;
  onFocus: () => void;
  onBlur: () => void;
  onKeyDown: KeyboardEventHandler<HTMLInputElement>;
  onClose: () => void;
}

export function RegionField({
  ref,
  inputRef,
  treeId,
  activeRowId,
  value,
  place,
  isInUse,
  isTravelling,
  className,
  onType,
  onFocus,
  onBlur,
  onKeyDown,
  onClose,
}: IRegionFieldProps) {
  const inputId = useId();
  const titleId = useId();

  useEffect(() => {
    const focusSearch = (event: globalThis.KeyboardEvent) => {
      if (event.key !== FOCUS_KEY || event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTyping(event.target)) return;
      event.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener('keydown', focusSearch);
    return () => window.removeEventListener('keydown', focusSearch);
  }, [inputRef]);

  return (
    <label
      ref={ref}
      htmlFor={inputId}
      onMouseDown={(event) => {
        if (event.target !== inputRef.current) event.preventDefault();
      }}
      className={cn(
        'flex h-12.5 cursor-text items-center gap-2.5 rounded-full border border-(--brain-ink)/20 bg-(--brain-pane)/80 pr-3.5 pl-4 text-(--brain-ink) backdrop-blur-md transition-[border-color,box-shadow]',
        'not-focus-within:hover:border-(--brain-ink)/40 focus-within:border-(--brain-accent) focus-within:ring-1 focus-within:ring-(--brain-accent)/40',
        className
      )}
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span id={titleId} className={CONTROL_TITLE}>
          {TITLE}
        </span>
        <Input
          ref={inputRef}
          id={inputId}
          type="text"
          role="combobox"
          value={value}
          placeholder={PLACEHOLDER}
          aria-labelledby={titleId}
          aria-haspopup="tree"
          aria-expanded={isInUse}
          aria-controls={treeId}
          aria-autocomplete="list"
          aria-activedescendant={activeRowId}
          autoComplete="off"
          spellCheck={false}
          data-testid="brain-region-search-input"
          className={cn(
            CONTROL_VALUE,
            'h-5 rounded-none border-0 p-0 text-ellipsis text-(--brain-ink) shadow-none placeholder:font-normal placeholder:text-(--brain-ink)/70 focus-visible:ring-0 md:text-base'
          )}
          onChange={(event) => onType(event.target.value)}
          onFocus={({ target }) => {
            onFocus();
            requestAnimationFrame(() => target.select());
          }}
          onBlur={onBlur}
          onKeyDown={onKeyDown}
        />
      </span>
      {!isInUse && (
        <kbd
          aria-hidden
          className="hidden h-5 items-center rounded border border-(--brain-ink)/25 px-1.5 text-xs text-(--brain-ink)/60 lg:flex"
        >
          {FOCUS_KEY}
        </kbd>
      )}
      {place === TreePlace.Unfolded && isInUse ? (
        <Button
          type="button"
          rounded
          variant="icon"
          tabIndex={-1}
          aria-label="Close the brain regions"
          onClick={onClose}
          className="-mr-1.5 size-7 p-0 text-(--brain-ink) hover:bg-(--brain-ink)/10"
        >
          <CloseOutlined />
        </Button>
      ) : (
        <span aria-hidden className="flex items-center text-(--brain-ink)/70">
          {isTravelling ? <LoadingOutlined spin /> : <SearchOutlined />}
        </span>
      )}
    </label>
  );
}

/** The field with nothing to choose from: no species yet, data only for the whole brain, or regions that did not load. */
export function LockedRegionField({
  value,
  note,
  onRetry,
  className,
}: {
  value?: string;
  note: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role={onRetry && 'alert'}
      data-testid="brain-region-locked"
      className={cn(
        'flex h-12.5 shrink-0 items-center gap-2.5 rounded-full border border-primary-9/10 bg-neutral-1 px-4 text-primary-9',
        className
      )}
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={SELECTOR_TITLE}>{TITLE}</span>
        <span className="flex items-baseline gap-2">
          {value && <span className={cn(CONTROL_VALUE, 'shrink-0')}>{value}</span>}
          <span className="truncate text-sm leading-5 text-neutral-4">{note}</span>
        </span>
      </span>
      {onRetry && (
        <Button
          type="button"
          rounded
          variant="icon"
          onClick={onRetry}
          className="-mr-2 h-7 shrink-0 px-2.5 text-sm font-bold text-primary-8 hover:bg-primary-9/10"
        >
          Try again
        </Button>
      )}
    </div>
  );
}
