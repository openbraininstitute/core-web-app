import { cn } from '@/utils/css-class';

import { MeterTone } from './types';

import type { TMeterPart, TMeterTone } from './types';

const TONE_CLASS: Record<TMeterTone, string> = {
  [MeterTone.Ink]: 'bg-primary-9',
  [MeterTone.Deep]: 'bg-primary-7',
  [MeterTone.Mid]: 'bg-primary-5',
  [MeterTone.Light]: 'bg-primary-2',
  [MeterTone.Muted]: 'bg-neutral-4',
  [MeterTone.Hatched]:
    'bg-[repeating-linear-gradient(135deg,var(--color-neutral-4)_0_2px,var(--color-neutral-2)_2px_5px)]',
};

const formatAmount = (value: number) => value.toLocaleString('en-US');

const percent = (value: number, total: number) => `${Math.round((value / total) * 100)}%`;

/** The square a table or legend shows beside a part's name. */
export function MeterSwatch({ tone, className }: { tone: TMeterTone; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('inline-block size-2.5 shrink-0 rounded-[2px]', TONE_CLASS[tone], className)}
    />
  );
}

/** One whole split into parts; its legend is the swatches the host shows beside each name. */
export function StackedMeter({
  parts,
  label,
  format = formatAmount,
  className,
}: {
  parts: TMeterPart[];
  /** What the whole is, for the accessible name. */
  label: string;
  format?: (value: number) => string;
  className?: string;
}) {
  const shown = parts.filter((part) => part.value > 0);
  const total = shown.reduce((sum, part) => sum + part.value, 0);
  const describe = (part: TMeterPart) =>
    `${part.label}: ${format(part.value)} (${percent(part.value, total)})`;

  return (
    <div
      role="img"
      aria-label={`${label}: ${shown.map(describe).join(', ') || 'none'}`}
      data-testid="stacked-meter"
      className={cn('bg-neutral-1 flex h-4 gap-0.5 overflow-hidden rounded', className)}
    >
      {shown.map((part) => (
        <span
          key={part.key}
          title={describe(part)}
          className={cn('min-w-1 basis-0', TONE_CLASS[part.tone])}
          style={{ flexGrow: part.value }}
        />
      ))}
    </div>
  );
}
