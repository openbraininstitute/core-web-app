import type { ReactNode } from 'react';
import type { TStatisticsRow } from '../types';

export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="shrink-0 text-neutral-4">{label}</dt>
      <dd className="min-w-0 text-right font-semibold text-primary-9 tabular-nums">{children}</dd>
    </div>
  );
}

export function StatisticsRows({ rows }: { rows: TStatisticsRow[] }) {
  return rows.map(({ label, value, unit }) => (
    <Row key={label} label={label}>
      {value} {unit && <span className="text-xs font-normal text-neutral-4">{unit}</span>}
    </Row>
  ));
}

/** The rows of a column: in two where it is wide. */
export function RowList({ children }: { children: ReactNode }) {
  return (
    <div className="@container">
      <dl className="grid gap-x-8 gap-y-1 text-sm @sm:grid-cols-2">{children}</dl>
    </div>
  );
}

/** A level of the selection: the neuron, an arbor, a section, a spine, or the spines of one of them. */
export function StatisticsColumn({
  title,
  colour,
  aside,
  name,
  children,
  'data-testid': testId,
}: {
  title: string;
  colour?: string;
  aside?: ReactNode;
  name: ReactNode;
  children: ReactNode;
  'data-testid': string;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-2" data-testid={testId}>
      <header className="flex min-h-10 items-center justify-between gap-2 border-b border-neutral-2">
        <h3 className="flex items-center gap-2 text-sm font-bold tracking-wider text-primary-9 uppercase">
          {colour && (
            <i className="inline-block size-3 rounded-sm" style={{ background: colour }} />
          )}
          {title}
        </h3>
        <div className="flex min-w-0 items-center text-xs text-neutral-4 tabular-nums">{aside}</div>
      </header>
      <p className="text-xl leading-tight font-bold text-primary-9 tabular-nums">{name}</p>
      {children}
    </section>
  );
}
