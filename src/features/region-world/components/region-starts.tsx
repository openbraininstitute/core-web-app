'use client';

import { ArrowRightOutlined, LoadingOutlined } from '@ant-design/icons';
import { groupBy, sortBy } from 'es-toolkit';
import { match } from 'ts-pattern';

import { START_ACTIVITIES } from '@/features/region-world/constants';
import { useRegionStarts } from '@/features/region-world/hooks/use-region-starts';
import { Button } from '@/ui/molecules/button';
import { ActivityRegistry } from '@/ui/segments/workflows/config';
import { formatCount } from '@/utils/format';

import type { TPlace } from '@/features/region-world/types';

type TShownStart = ReturnType<typeof useRegionStarts>['starts'][number];

const stateOf = (shown: TShownStart, place: TPlace) =>
  match(shown)
    .with({ isCounting: true }, () => 'Looking for inputs')
    .with({ isReady: false }, () => `No input in ${place}`)
    .with({ count: 1 }, () => `1 input in ${place}`)
    .otherwise(({ count }) =>
      count > 0 ? `${formatCount(count)} inputs in ${place}` : 'Inputs could not be counted'
    );

export function RegionStarts({ regionId, place }: { regionId: string; place: TPlace }) {
  const { starts, start } = useRegionStarts({ regionId });
  const isCounted = starts.every(({ isCounting }) => !isCounting);
  const ordered = isCounted ? sortBy(starts, [({ isReady }) => !isReady]) : starts;
  const byActivity = groupBy(ordered, ({ start: { activity } }) => activity);

  return (
    <section aria-labelledby="region-world-starts" className="flex flex-col gap-4">
      <h2 id="region-world-starts" className="text-xl font-semibold text-(--brain-ink)">
        Start from {place}
      </h2>
      <div className="grid gap-x-6 gap-y-5 @xl/world:grid-cols-2">
        {START_ACTIVITIES.filter((activity) => byActivity[activity]).map((activity) => (
          <div key={activity} className="flex flex-col">
            <h3 className="border-b border-(--brain-ink)/15 pb-2 text-sm font-semibold text-(--brain-ink)/70">
              {ActivityRegistry[activity].label}
            </h3>
            {byActivity[activity].map((shown) => (
              <Button
                key={shown.start.workflow.targetType}
                type="button"
                variant="icon"
                disabled={!shown.isReady || shown.isCounting || shown.isStarting}
                data-testid={`region-world-start-${shown.start.workflow.targetType}`}
                onClick={() => void start(shown.start)}
                className="group h-auto justify-between gap-3 rounded-none border-b border-(--brain-ink)/10 px-1 py-2.5 text-left whitespace-normal text-(--brain-ink) hover:bg-(--brain-ink)/8 focus-visible:ring-(--brain-accent)/60 disabled:opacity-45"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="text-sm font-medium">{shown.start.workflow.label}</span>
                  <span className="text-xs font-normal text-(--brain-ink)/65">
                    {stateOf(shown, place)}
                  </span>
                </span>
                {shown.isStarting ? (
                  <LoadingOutlined spin />
                ) : (
                  <ArrowRightOutlined className="opacity-60 transition-transform duration-200 ease-out-expo group-hover:translate-x-1 group-hover:opacity-100" />
                )}
              </Button>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
