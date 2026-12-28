'use client';

import { ArrowRightOutlined, LoadingOutlined } from '@ant-design/icons';
import { groupBy } from 'es-toolkit';
import { match, P } from 'ts-pattern';

import { getEntityByExtendedType } from '@/entity-configuration/domain/helpers';
import { CARD, START_ACTIVITIES } from '@/features/region-world/constants';
import { useRegionStarts } from '@/features/region-world/hooks/use-region-starts';
import { Button } from '@/ui/molecules/button';
import { Skeleton } from '@/ui/molecules/skeleton';
import { ActivityRegistry } from '@/ui/segments/workflows/config';
import { cn } from '@/utils/css-class';
import { formatCount } from '@/utils/format';

import type { TPlace } from '@/features/region-world/types';

type TShownStart = ReturnType<typeof useRegionStarts>['starts'][number];

const missingOf = ({ missing, start: { activity } }: TShownStart) =>
  missing
    .map(({ type, filters }) => {
      const title = getEntityByExtendedType({ type })?.title ?? type;
      return filters
        ? `${title} ready to ${ActivityRegistry[activity].label.toLowerCase()}`
        : title;
    })
    .join(', ');

function StartCard({ shown, onStart }: { shown: TShownStart; onStart: () => void }) {
  const { isCounting, isReady, isStarting, count, start } = shown;
  const isOff = !isCounting && !isReady;
  return (
    <Button
      type="button"
      variant="icon"
      disabled={!isReady || isCounting || isStarting}
      data-testid={`region-world-start-${start.workflow.targetType}`}
      onClick={onStart}
      className={cn(
        CARD,
        'group h-auto justify-between gap-3 px-4 py-2.5 text-left whitespace-normal active:scale-[0.98] disabled:opacity-100',
        isOff && 'border-(--brain-ink)/15 bg-transparent text-(--brain-ink)/75'
      )}
    >
      <span className="flex min-w-0 flex-col">
        <span className="text-sm font-medium">{start.workflow.label}</span>
        <span className="text-xs font-normal tabular-nums opacity-75 group-disabled:opacity-90">
          {match({ isCounting, isReady, count })
            .with({ isCounting: true }, () => (
              <Skeleton as="span" className="my-1 block h-2.5 w-14 bg-neutral-2" />
            ))
            .with({ isReady: false }, () => `Missing: ${missingOf(shown)}`)
            .with({ count: 1 }, () => '1 input')
            .with({ count: P.number.positive() }, () => `${formatCount(count)} inputs`)
            .otherwise(() => 'Inputs could not be counted')}
        </span>
      </span>
      {isStarting && <LoadingOutlined spin />}
      {!isStarting && !isOff && (
        <ArrowRightOutlined className="opacity-50 transition duration-200 ease-out-expo group-hover:translate-x-0.5 group-hover:opacity-100" />
      )}
    </Button>
  );
}

export function RegionStarts({
  regionId,
  hierarchyId,
  place,
}: {
  regionId: string;
  hierarchyId: string;
  place: TPlace;
}) {
  const { starts, start } = useRegionStarts({ regionId, hierarchyId });
  const byActivity = groupBy(starts, ({ start: { activity } }) => activity);

  return (
    <section aria-labelledby="region-world-starts" className="flex flex-col gap-4">
      <h2 id="region-world-starts" className="text-xl font-semibold text-(--brain-ink)">
        Start from {place}
      </h2>
      <div className="flex flex-col gap-6">
        {START_ACTIVITIES.filter((activity) => byActivity[activity]).map((activity) => (
          <div key={activity} className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-(--brain-ink)/75">
              {ActivityRegistry[activity].label}
            </h3>
            <div className="grid gap-2 @md/world:grid-cols-2 @4xl/world:grid-cols-3">
              {byActivity[activity].map((shown) => (
                <StartCard
                  key={shown.start.workflow.targetType}
                  shown={shown}
                  onStart={() => void start(shown.start)}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
