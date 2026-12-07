'use client';

import { WarningFilled } from '@ant-design/icons';
import { Switch } from 'antd';
import { useState } from 'react';

import { Chevron } from '@/features/scan-config/components/components';
import { renderMathInText } from '@/features/scan-config/components/shared/render-math-in-text';
import {
  type ConfigSchema,
  type IScanDimension,
  SCAN_TYPE_KEY,
  ScanType,
  type TScanType,
} from '@/features/scan-config/types';
import {
  useReportIssue,
  useSetConfig,
  useWholeConfig,
} from '@/features/scan-config/use-config-store';
import { cn } from '@/utils/css-class';

import { coupledSize, gridSize, hasScanType, scanDimensions, scanTypeOf } from './scan-dimensions';

const TYPE_HINT: Record<TScanType, string> = {
  [ScanType.Grid]: 'Every combination of the scanned values runs.',
  [ScanType.Coupled]:
    'The scanned values are paired by position: the first value of every scanned field runs as one configuration, then the second, and so on.',
};

const COUPLED_LENGTHS_ISSUE =
  'A coupled scan pairs values by position, so every scanned field needs the same number of values.';

const configurations = (count: number) =>
  `${count} ${count === 1 ? 'configuration' : 'configurations'}`;

/**
 * Grid or coupled, with the number of configurations; it opens upwards onto the scanned fields.
 * Shown once two fields are scanned, or while the config is coupled.
 */
export function ScanTypePanel({
  schema,
  disabled,
  onPick,
}: {
  schema: ConfigSchema;
  disabled: boolean;
  onPick: (dimension: IScanDimension) => void;
}) {
  const config = useWholeConfig();
  const setConfig = useSetConfig();
  const [open, setOpen] = useState(false);

  const dimensions = scanDimensions(config, schema);
  const scanType = scanTypeOf(config);
  const coupled = scanType === ScanType.Coupled;
  const size = coupledSize(dimensions);
  const isShort = (dimension: IScanDimension) => coupled && dimension.values.length < size;
  const mismatched = dimensions.some(isShort);
  const shown = hasScanType(schema) && (dimensions.length > 1 || coupled);

  useReportIssue(SCAN_TYPE_KEY, shown && mismatched ? COUPLED_LENGTHS_ISSUE : undefined);

  if (!shown) return null;

  const total = coupled ? size : gridSize(dimensions);
  const setScanType = (next: TScanType) =>
    setConfig((previous) => ({ ...previous, [SCAN_TYPE_KEY]: next }));

  return (
    <section
      data-testid="scan-config-scan-panel"
      data-scan-type={scanType}
      aria-label="Scan"
      className="border-neutral-2 mb-3 rounded-xl border bg-white px-3 py-2"
    >
      <div
        className={cn(
          'grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none',
          open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
        )}
        inert={!open}
      >
        <div className="min-h-0 overflow-hidden">
          <ul className="flex max-h-40 flex-col gap-0.5 overflow-y-auto text-xs">
            {dimensions.map((dimension) => (
              <li key={JSON.stringify(dimension.path)}>
                <button
                  type="button"
                  data-testid="scan-config-scan-dimension"
                  title="Show this field"
                  onClick={() => onPick(dimension)}
                  className="hover:bg-neutral-1 flex w-full cursor-pointer items-baseline gap-2 rounded px-1 py-0.5 text-left"
                >
                  <span className="min-w-0 flex-1 truncate">
                    <span className="text-neutral-4">{dimension.owner} · </span>
                    <span className="text-primary-9">{renderMathInText(dimension.label)}</span>
                  </span>
                  <span
                    className={cn(
                      'shrink-0 font-semibold tabular-nums',
                      isShort(dimension) ? 'text-warning' : 'text-primary-9'
                    )}
                  >
                    {isShort(dimension)
                      ? `${dimension.values.length} of ${size}`
                      : dimension.values.length}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="border-neutral-2 mt-1.5 mb-2 border-b" />
        </div>
      </div>

      <div className="flex items-center gap-2">
        <h4 className="text-primary-9 shrink-0 text-sm font-semibold">Scan:</h4>
        <div className="flex shrink-0 items-center gap-1.5">
          <TypeLabel
            type={ScanType.Grid}
            label="Grid"
            active={!coupled}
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
            label="Coupled"
            active={coupled}
            disabled={disabled}
            onPick={setScanType}
          />
        </div>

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
            {!coupled && ` = ${dimensions.map((dimension) => dimension.values.length).join(' × ')}`}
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

function TypeLabel({
  type,
  label,
  active,
  disabled,
  onPick,
}: {
  type: TScanType;
  label: string;
  active: boolean;
  disabled: boolean;
  onPick: (type: TScanType) => void;
}) {
  return (
    <button
      type="button"
      tabIndex={-1}
      data-testid={`scan-config-scan-type-${type}`}
      title={TYPE_HINT[type]}
      disabled={disabled}
      onClick={() => {
        if (!active) onPick(type);
      }}
      className={cn(
        'cursor-pointer text-xs transition-colors disabled:cursor-default',
        active ? 'text-primary-9 font-bold' : 'text-neutral-4 hover:text-primary-8'
      )}
    >
      {label}
    </button>
  );
}
