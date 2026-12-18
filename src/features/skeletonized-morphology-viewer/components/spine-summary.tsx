import { match, P } from 'ts-pattern';

import { formatFixed, formatInt, sectionSpines, spineTypeCounts } from '../helpers';
import { StatisticsColumn } from './statistics-column';

import type { IArbor, TMarkPalette, TSpinyMorphology } from '../types';

const SPINE_HINT = 'Click a spine in the 3D view, or pick one of a section, to see its details';

/** The spines of a section, of an arbor or of the neuron: how many, how dense, and of which types. */
export function SpineSummary({
  morphology,
  arbor,
  section,
  palette,
}: {
  morphology: TSpinyMorphology;
  arbor: IArbor | null;
  section: number | null;
  palette: TMarkPalette;
}) {
  const { aside, counts } = match({ arbor, section })
    .with({ section: P.number }, ({ section: row }) => ({
      aside: `on section ${row}`,
      counts: sectionSpines(morphology, row),
    }))
    .with({ arbor: P.nonNullable }, ({ arbor: a }) => ({ aside: `on ${a.name}`, counts: a }))
    .otherwise(() => ({ aside: 'all arbors', counts: morphology.analysis.totals }));
  const types = spineTypeCounts(morphology.index.typeNames, counts, palette);
  const most = types[0]?.count ?? 0;
  return (
    <StatisticsColumn
      title="Spines"
      aside={aside}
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
      {types.length > 0 && <p className="text-xs text-neutral-4">{SPINE_HINT}</p>}
    </StatisticsColumn>
  );
}
