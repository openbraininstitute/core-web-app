'use client';

import { WarningFilled } from '@ant-design/icons';
import { Switch } from 'antd';
import { isEqual } from 'es-toolkit';
import { useCallback, useState } from 'react';

import { Chevron } from '@/features/scan-config/components/components';
import { renderMathInText } from '@/features/scan-config/components/shared/render-math-in-text';
import { ScanHintTooltip } from '@/features/scan-config/components/shared/scan-hint';
import {
  type Config,
  type ConfigSchema,
  type IScanDimension,
  SCAN_TYPE_KEY,
  ScanType,
  type TScanType,
} from '@/features/scan-config/types';
import {
  useConfigValue,
  useReportIssue,
  useSetConfig,
} from '@/features/scan-config/use-config-store';
import { Collapse } from '@/ui/molecules/collapse';
import { cn } from '@/utils/css-class';

import { coupledSize, gridSize, scanDimensions, scanTypeOf } from './scan-dimensions';

const TYPE_LABEL: Record<TScanType, string> = {
  [ScanType.Grid]: 'Grid',
  [ScanType.Coupled]: 'Coupled',
};

const TYPE_HINT: Record<TScanType, string> = {
  [ScanType.Grid]: 'every combination of the scanned values runs.',
  [ScanType.Coupled]:
    'values are paired by position, the first of every field together, then the second, and so on. Every scanned field needs the same number of values.',
};

const SCAN_TYPE_HINT_TITLE = 'How the scanned values combine';
const ONE_FIELD_HINT = 'Both give the same result until you scan a second field.';

const COUPLED_LENGTHS_ISSUE =
  'A coupled scan pairs values by position, so every scanned field needs the same number of values.';

const configurations = (count: number) =>
  `${count} ${count === 1 ? 'configuration' : 'configurations'}`;

/** Shown once a field holds several values, or while the config is coupled. */
export function ScanTypePanel({
  schema,
  disabled,
  onPick,
}: {
  schema: ConfigSchema;
  disabled: boolean;
  onPick: (dimension: IScanDimension) => void;
}) {
  const { scanType, dimensions } = useConfigValue(
    useCallback(
      (config: Config) => ({
        scanType: scanTypeOf(config),
        dimensions: scanDimensions(config, schema),
      }),
      [schema]
    ),
    isEqual
  );
  const setConfig = useSetConfig();
  const [open, setOpen] = useState(false);

  const coupled = scanType === ScanType.Coupled;
  const size = coupledSize(dimensions);
  const isShort = (dimension: IScanDimension) => coupled && dimension.values.length < size;
  const mismatched = dimensions.some(isShort);
  const shown =
    SCAN_TYPE_KEY in schema.properties &&
    (dimensions.some((dimension) => dimension.values.length > 1) || coupled);

  useReportIssue(SCAN_TYPE_KEY, shown && mismatched ? COUPLED_LENGTHS_ISSUE : undefined);

  if (!shown) return null;

  const grid = gridSize(dimensions);
  const total = coupled ? size : grid;
  const setScanType = (next: TScanType) =>
    setConfig((previous) => ({ ...previous, [SCAN_TYPE_KEY]: next }));

  return (
    <section
      data-testid="scan-config-scan-panel"
      data-scan-type={scanType}
      aria-label="Scan"
      className="border-neutral-2 mb-3 rounded-xl border bg-white px-3 py-2"
    >
      <Collapse open={open}>
        <ul className="flex max-h-40 flex-col gap-0.5 overflow-y-auto text-xs">
          {dimensions.map((dimension) => {
            const short = isShort(dimension);
            return (
              <li key={JSON.stringify(dimension.path)}>
                <button
                  type="button"
                  data-testid="scan-config-scan-dimension"
                  title={`${dimension.owner} · ${dimension.label.replaceAll('$', '')}`}
                  onClick={() => onPick(dimension)}
                  className="hover:bg-neutral-1 flex w-full cursor-pointer items-baseline gap-2 rounded px-1 py-0.5 text-left"
                >
                  <span
                    data-testid="scan-config-scan-dimension-name"
                    className="line-clamp-2 min-w-0 flex-1 wrap-anywhere"
                  >
                    <span className="text-neutral-4">{dimension.owner} · </span>
                    <span className="text-primary-9">{renderMathInText(dimension.label)}</span>
                  </span>
                  <span
                    className={cn(
                      'shrink-0 font-semibold tabular-nums',
                      short ? 'text-warning' : 'text-primary-9'
                    )}
                  >
                    {short ? `${dimension.values.length} of ${size}` : dimension.values.length}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="border-neutral-2 mt-1.5 mb-2 border-b" />
      </Collapse>

      <div className="flex items-center gap-2">
        <h4 className="text-primary-9 shrink-0 text-sm font-semibold">Scan:</h4>
        <ScanHintTooltip
          title={SCAN_TYPE_HINT_TITLE}
          hint={
            <ScanTypeHint
              counts={{ [ScanType.Grid]: grid, [ScanType.Coupled]: size }}
              oneField={dimensions.length === 1}
            />
          }
        >
          <div data-testid="scan-config-scan-type" className="flex shrink-0 items-center gap-1.5">
            <TypeLabel
              type={ScanType.Grid}
              current={scanType}
              disabled={disabled}
              onPick={setScanType}
            />
            <Switch
              size="small"
              data-testid="scan-config-scan-type-switch"
              aria-label="Pair the scanned values by position"
              checked={coupled}
              disabled={disabled}
              onChange={(checked) => setScanType(checked ? ScanType.Coupled : ScanType.Grid)}
              style={{ backgroundColor: 'var(--color-primary-8)' }}
            />
            <TypeLabel
              type={ScanType.Coupled}
              current={scanType}
              disabled={disabled}
              onPick={setScanType}
            />
          </div>
        </ScanHintTooltip>

        <div className="ml-auto flex min-w-0 items-center gap-2">
          {mismatched && (
            <WarningFilled
              data-testid="scan-config-scan-mismatch"
              title={COUPLED_LENGTHS_ISSUE}
              className="text-warning! text-sm"
            />
          )}
          <span
            data-testid="scan-config-scan-size"
            title={configurations(total)}
            className="text-primary-9 min-w-0 truncate text-xs font-bold tabular-nums"
          >
            {total}
            {!coupled &&
              dimensions.length > 1 &&
              ` = ${dimensions.map((dimension) => dimension.values.length).join(' × ')}`}
          </span>
          <button
            type="button"
            data-testid="scan-config-scan-expand"
            aria-expanded={open}
            aria-label={open ? 'Hide the scanned fields' : 'Show the scanned fields'}
            onClick={() => setOpen((was) => !was)}
            className="text-primary-8 hover:bg-neutral-1 flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors"
          >
            <Chevron rotate={open ? 90 : -90} />
          </button>
        </div>
      </div>
    </section>
  );
}

function ScanTypeHint({
  counts,
  oneField,
}: {
  counts: Record<TScanType, number>;
  oneField: boolean;
}) {
  return (
    <>
      {[ScanType.Grid, ScanType.Coupled].map((type) => (
        <span key={type} data-testid={`scan-config-scan-type-hint-${type}`} className="mt-1 block">
          <span className="font-semibold">{TYPE_LABEL[type]}:</span> {TYPE_HINT[type]} Here:{' '}
          {configurations(counts[type])}.
        </span>
      ))}
      {oneField && <span className="mt-1 block">{ONE_FIELD_HINT}</span>}
    </>
  );
}

function TypeLabel({
  type,
  current,
  disabled,
  onPick,
}: {
  type: TScanType;
  current: TScanType;
  disabled: boolean;
  onPick: (type: TScanType) => void;
}) {
  const active = type === current;
  return (
    <button
      type="button"
      tabIndex={-1}
      data-testid={`scan-config-scan-type-${type}`}
      disabled={disabled}
      onClick={() => {
        if (!active) onPick(type);
      }}
      className={cn(
        'cursor-pointer text-xs transition-colors disabled:cursor-default',
        active ? 'text-primary-9 font-bold' : 'text-neutral-4 hover:text-primary-8'
      )}
    >
      {TYPE_LABEL[type]}
    </button>
  );
}
