import { formatFixed, formatInt, spineTypeCounts } from '../helpers';
import { StatisticsColumn } from './statistics-column';

import type { TSpineCounts } from '../types';

/** The spines of a section, of an arbor or of the neuron: how many, how dense, and of which types. */
export function SpineSummary({
  typeNames,
  counts,
  of,
  hint,
}: {
  typeNames: string[];
  counts: TSpineCounts;
  /** What they are on; null for the neuron. */
  of: string | null;
  hint: string | null;
}) {
  const types = spineTypeCounts(typeNames, counts);
  const most = types[0]?.count ?? 0;
  return (
    <StatisticsColumn
      title="Spines"
      aside={of ? `on ${of}` : 'all arbors'}
      name={
        <>
          {formatInt(counts.spines)}{' '}
          <span className="text-xs font-normal text-neutral-4">
            {formatFixed(counts.density, 3)} per µm
          </span>
        </>
      }
      data-testid="spiny-spine-summary"
    >
      <dl className="grid grid-cols-[max-content_1fr_max-content] items-center gap-x-3 gap-y-1 text-sm">
        {types.map((t) => (
          <div key={t.name} className="contents">
            <dt className="text-neutral-4">{t.name}</dt>
            <dd>
              <i
                className="block h-2 min-w-0.5 rounded-r-sm"
                style={{ width: `${(t.count / most) * 100}%`, background: t.colour }}
              />
            </dd>
            <dd className="text-right font-semibold text-primary-9 tabular-nums">
              {formatInt(t.count)}
            </dd>
          </div>
        ))}
      </dl>
      {hint && types.length > 0 && <p className="text-xs text-neutral-4">{hint}</p>}
    </StatisticsColumn>
  );
}
