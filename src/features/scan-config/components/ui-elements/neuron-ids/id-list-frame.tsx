import {
  CopyOutlined,
  DeleteOutlined,
  DownOutlined,
  EditOutlined,
  RightOutlined,
} from '@ant-design/icons';
import { Button } from 'antd';
import { Fragment, useRef, useState } from 'react';

import NumberEditor from '@/features/scan-config/components/ui-elements/neuron-ids/number-editor';
import { neuronIdListName, neuronIdsText } from '@/features/scan-config/helpers';
import { Input } from '@/ui/molecules/input';
import { cn } from '@/utils/css-class';

import type React from 'react';
import type { TNeuronIdList } from '@/features/scan-config/types';

/** One ID list of a `neuron_ids` field; with `onToggle` it shows as a row that opens on click. */
export default function IdListFrame({
  list,
  index,
  disabled,
  scanned,
  open,
  onToggle,
  duplicateName,
  onChange,
  onRemove,
}: {
  list: TNeuronIdList;
  index: number;
  disabled: boolean;
  /** one of several lists, so it is named and can be removed */
  scanned: boolean;
  open: boolean;
  onToggle?: () => void;
  duplicateName: boolean;
  onChange: (list: TNeuronIdList) => void;
  onRemove: () => void;
}) {
  const [edit, setEdit] = useState(false);

  const ids = [...new Set(list.elements)].sort((a, b) => a - b);
  const setIds = (elements: number[]) => onChange({ ...list, elements });
  const collapsed = onToggle !== undefined && !open;
  const empty = scanned && ids.length === 0;
  const nameControl = (
    <ListName
      list={list}
      index={index}
      disabled={disabled}
      onRename={(name) => onChange({ ...list, name })}
    />
  );

  return (
    <div
      data-testid="scan-config-neuron-ids-list"
      className={cn(
        'flex w-full min-w-0 flex-col gap-3 rounded-lg border border-neutral-2 p-3',
        empty && 'border-warning'
      )}
    >
      {scanned && (
        <div className="flex min-w-0 items-center gap-2">
          {onToggle ? (
            <ListToggle list={list} index={index} open={open} onToggle={onToggle} />
          ) : (
            nameControl
          )}
          {!disabled && (
            <button
              type="button"
              data-testid="scan-config-neuron-ids-remove-list"
              aria-label={`Remove list ${index + 1}`}
              className="flex shrink-0 cursor-pointer items-center text-sm text-neutral-3 hover:text-primary-8"
              onClick={onRemove}
            >
              <DeleteOutlined />
            </button>
          )}
        </div>
      )}

      {!collapsed && (
        <>
          {onToggle && !disabled && nameControl}
          {edit ? (
            <IdsEditor
              initial={ids.join(', ')}
              disabled={disabled}
              onCancel={() => setEdit(false)}
              onApply={(next) => {
                setIds(next);
                setEdit(false);
              }}
            />
          ) : (
            <Ids
              ids={ids}
              onEditClick={() => setEdit(true)}
              disabled={disabled}
              onDeleteItem={(deleteId: number) => setIds(ids.filter((id) => id !== deleteId))}
              onClear={() => setIds([])}
            />
          )}
          {!edit && !disabled && (
            <HighlightedInput
              maxLength={1000}
              handleAddIdsClick={(added) =>
                setIds([...new Set([...ids, ...added])].sort((a, b) => a - b))
              }
            />
          )}
          {empty && <p className="text-xs text-warning-ink">Add at least one ID</p>}
          {duplicateName && (
            <p className="text-xs text-warning-ink">Another list has the same name</p>
          )}
        </>
      )}
    </div>
  );
}

function ListName({
  list,
  index,
  disabled,
  onRename,
}: {
  list: TNeuronIdList;
  index: number;
  disabled: boolean;
  onRename: (name: string) => void;
}) {
  const name = neuronIdListName(list);
  if (disabled) {
    return (
      <span className="min-w-0 flex-1 truncate font-semibold text-primary-8">
        {name ?? `List ${index + 1}`}
      </span>
    );
  }
  return (
    <Input
      data-testid="scan-config-neuron-ids-name"
      aria-label={`Name of list ${index + 1}`}
      placeholder={`List ${index + 1}`}
      value={name ?? ''}
      onChange={(e) => onRename(e.currentTarget.value)}
      className="h-8 flex-1 border-neutral-2 text-primary-9 placeholder:text-neutral-3"
    />
  );
}

function ListToggle({
  list,
  index,
  open,
  onToggle,
}: {
  list: TNeuronIdList;
  index: number;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      data-testid="scan-config-neuron-ids-toggle"
      aria-expanded={open}
      className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left text-primary-8"
      onClick={onToggle}
    >
      {open ? (
        <DownOutlined className="shrink-0 text-xs" />
      ) : (
        <RightOutlined className="shrink-0 text-xs" />
      )}
      <span className="min-w-0 truncate font-semibold">
        {neuronIdListName(list) ?? `List ${index + 1}`}
      </span>
      {!open && (
        <span className="min-w-0 truncate text-sm text-neutral-4">
          {neuronIdsText(list.elements)}
        </span>
      )}
    </button>
  );
}

function IdsEditor({
  initial,
  disabled,
  onCancel,
  onApply,
}: {
  initial: string;
  disabled: boolean;
  onCancel: () => void;
  onApply: (ids: number[]) => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [isTextValid, setIsTextValid] = useState(true);

  return (
    <>
      <NumberEditor
        value={draft}
        setIsTextValid={setIsTextValid}
        setValue={setDraft}
        disabled={disabled}
      />
      <div className="flex gap-2 mt-3 justify-end">
        <Button className="border-none bg-transparent text-primary-8" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          data-testid="scan-config-neuron-ids-apply"
          className="text-primary-8 rounded-full font-bold"
          onClick={() => (isTextValid ? onApply(parseCsvIntegers(draft)) : onCancel())}
          disabled={!isTextValid || disabled}
        >
          Apply
        </Button>
      </div>
    </>
  );
}

function parseCsvIntegers(data: string): number[] {
  if (!data) return [];

  const result = new Set<number>();
  const len = data.length;
  let current = 0;
  let hasDigit = false;

  for (let i = 0; i < len; i++) {
    const charCode = data.charCodeAt(i);

    // Character codes for '0'-'9' are 48-57
    if (charCode >= 48 && charCode <= 57) {
      current = current * 10 + (charCode - 48);
      hasDigit = true;
      continue;
    }

    // Delimiters: comma (44), newline (10), carriage return (13), space (32)
    if (charCode === 44 || charCode === 10 || charCode === 13 || charCode === 32) {
      if (hasDigit) {
        result.add(current);
        current = 0;
        hasDigit = false;
      }
      continue;
    }

    throw new Error('Invalid integer');
  }

  if (hasDigit) {
    result.add(current);
  }

  return Array.from(result).sort((a, b) => a - b);
}

const Ids = ({
  ids,
  onEditClick,
  disabled,
  onDeleteItem,
  onClear,
}: {
  ids: number[];
  onDeleteItem: (id: number) => void;
  onEditClick: () => void;
  disabled?: boolean;
  onClear: () => void;
}) => {
  const containerClass = 'w-full grid grid-cols-4 gap-1';
  const elementClass =
    'border border-gray-200 rounded-full py-1 px-0 text-primary-8 font-bold flex items-center justify-center gap-1 text-xs';
  const LIMIT = 12;
  const head = ids.length <= LIMIT * 2 ? ids : ids.slice(0, LIMIT);
  const tail = ids.length <= LIMIT * 2 ? [] : ids.slice(-LIMIT);

  const getTotalIdsText = () => {
    if (ids.length === 0) return 'No IDs';
    if (ids.length === 1) return '1 ID';
    return `${ids.length} IDs`;
  };

  return (
    <div className="w-full">
      <div className="flex justify-between items-center mb-3">
        <div data-testid="scan-config-neuron-ids-count" className="text-primary-8">
          {getTotalIdsText()}
        </div>
        <div className="flex gap-2 justify-end">
          {!disabled && (
            <>
              <button
                type="button"
                className="text-gray-500 flex justify-center items-center border border-gray-200 px-2 py-1 rounded-full text-primary-9 text-sm gap-2"
                onClick={onClear}
              >
                Clear <DeleteOutlined className="text-xs" />
              </button>
              <button
                type="button"
                data-testid="scan-config-neuron-ids-edit"
                className="text-gray-500 flex justify-center items-center border border-gray-200 px-2 py-1 rounded-full text-primary-9 text-sm gap-2"
                onClick={onEditClick}
              >
                Edit <EditOutlined className="text-xs" />
              </button>
            </>
          )}
          <CopyButton textToCopy={ids.join(', ')} />
        </div>
      </div>
      <div className={containerClass}>
        {head.map((id) => (
          <div key={id} className={elementClass}>
            {id}
            {!disabled && <DeleteOutlined onClick={() => onDeleteItem(id)} />}
          </div>
        ))}
      </div>

      {tail.length > 0 && (
        <div className="w-full flex justify-center my-3">
          <button
            type="button"
            className="text-gray-500 flex justify-center items-center border border-gray-200 py-2 rounded-full text-primary-9 w-[100px] text-sm"
            onClick={onEditClick}
          >
            {!disabled ? 'View/Edit all IDs' : 'View all IDs'}
          </button>
        </div>
      )}

      {tail.length > 0 && (
        <div className={containerClass}>
          {tail.map((id) => (
            <div key={id} className={elementClass}>
              {id}
              {!disabled && <DeleteOutlined onClick={() => onDeleteItem(id)} />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const CopyButton = ({ textToCopy }: { textToCopy: string }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      // biome-ignore lint/suspicious/noConsole: Error logging required
      console.error('Clipboard write failed:', err);
    }
  };

  return (
    <button
      type="button"
      className="text-gray-500 flex justify-center items-center border border-gray-200 px-2 py-1 rounded-full text-primary-9 text-sm gap-2"
      onClick={handleCopy}
    >
      {copied ? 'Copied!' : 'Copy'} <CopyOutlined className="text-xs" />
    </button>
  );
};

const HighlightedInput = ({
  handleAddIdsClick,
  maxLength = 1000,
}: {
  handleAddIdsClick: (ids: number[]) => void;
  maxLength: number;
}) => {
  const [value, setValue] = useState<string>('');
  const [error, setError] = useState('');
  const backdropRef = useRef<HTMLDivElement>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;

    if (newValue.length > maxLength) return;

    setValue(newValue);

    const segments = newValue.split(',');
    const hasInvalidSegment = segments.some((segment) => {
      const isValid = /^\s*\d*\s*$/.test(segment);
      return !isValid && segment.trim() !== '';
    });

    if (hasInvalidSegment) {
      setError('Invalid input: Please enter only numbers and commas.');
    } else {
      setError('');
    }
  };

  const handleScroll = (e: React.UIEvent<HTMLInputElement>) => {
    if (backdropRef.current) {
      backdropRef.current.scrollLeft = e.currentTarget.scrollLeft;
    }
  };

  const renderHighlights = () => {
    const segments = value.split(',');

    return segments.map((segment, index) => {
      const isLast = index === segments.length - 1;
      const isValid = /^\s*\d*\s*$/.test(segment);

      return (
        // biome-ignore lint/suspicious/noArrayIndexKey: intentional
        <Fragment key={index}>
          <span
            className={
              !isValid ? 'bg-red-100 text-red-600 ring-2 ring-red-100 rounded-sm' : 'text-gray-800'
            }
          >
            {segment}
          </span>
          {!isLast && <span className="text-gray-800">,</span>}
        </Fragment>
      );
    });
  };

  const disabled = !!error || value === '';

  return (
    <div>
      <div className="grid w-full grid-cols-10 gap-2">
        <div className="relative border border-gray-200 rounded-md focus-within:ring-1 focus-within:border-0 focus-within:ring-gray-200 bg-white overflow-hidden flex items-center col-span-7">
          <div
            ref={backdropRef}
            className="absolute inset-0 px-3 py-2 font-mono text-sm whitespace-pre overflow-hidden pointer-events-none z-0"
            aria-hidden="true"
          >
            {renderHighlights()}
          </div>

          <input
            type="text"
            value={value}
            onChange={handleChange}
            onScroll={handleScroll}
            maxLength={maxLength}
            className="w-full px-3 py-2 font-mono text-sm text-transparent bg-transparent caret-black outline-none block z-10 placeholder:text-xs"
            spellCheck={false}
            placeholder="Type comma separated list of IDs"
            title="Type comma separated list of IDs"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();

                if (disabled) return;
                const ids = parseCsvIntegers(value);
                handleAddIdsClick(ids);
                setValue('');
              }
            }}
          />
        </div>
        <button
          type="button"
          className={cn(
            'col-span-3 border border-gray-200 px-2 rounded-full',
            disabled ? 'text-gray-200' : 'text-green-600'
          )}
          disabled={disabled}
          onClick={() => {
            if (disabled) return;
            const ids = parseCsvIntegers(value);
            handleAddIdsClick(ids);
            setValue('');
          }}
        >
          Add IDs
        </button>
      </div>

      <div className="flex justify-between">
        <div className="text-red-500 text-xs">{error}</div>
        {value.length >= maxLength && (
          <div className="text-xs  text-red-500">
            {value.length} / {maxLength} characters
          </div>
        )}
      </div>
    </div>
  );
};
