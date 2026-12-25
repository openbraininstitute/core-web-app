'use client';

import { isNotNil } from 'es-toolkit';
import { useState } from 'react';
import { match } from 'ts-pattern';

import { RecordSkeletons, RegionRecords } from '@/features/region-world/components/region-records';
import { CARD } from '@/features/region-world/constants';
import { fullestOf, isAllCounted, isCounted, totalOf } from '@/features/region-world/helpers';
import { Button } from '@/ui/molecules/button';
import { Skeleton } from '@/ui/molecules/skeleton';
import { SegmentedTabs } from '@/ui/molecules/tabs/segmented-tabs';
import { cn } from '@/utils/css-class';
import { formatCount } from '@/utils/format';

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { IRegionDataGroup, IRegionDataType, TPlace } from '@/features/region-world/types';

function TypeCard({
  type,
  isChosen,
  onChoose,
}: {
  type: IRegionDataType;
  isChosen: boolean;
  onChoose: () => void;
}) {
  return (
    <Button
      type="button"
      variant="icon"
      aria-pressed={isChosen}
      disabled={type.count === 0}
      data-testid={`region-world-type-${type.type}`}
      onClick={onChoose}
      className={cn(
        CARD,
        'group h-auto flex-col items-start justify-start gap-0.5 px-4 py-3 text-left whitespace-normal active:scale-[0.98] disabled:opacity-100',
        isChosen && 'border-primary-7 ring-1 ring-primary-7 hover:border-primary-7'
      )}
    >
      <span className="text-2xl font-semibold tabular-nums group-disabled:opacity-50">
        {match(type.count)
          .with(undefined, () => (
            <Skeleton as="span" className="my-1.5 block h-5 w-12 bg-neutral-1" />
          ))
          .with(null, () => '–')
          .otherwise(formatCount)}
      </span>
      <span className="text-sm font-normal text-primary-9/75 group-disabled:opacity-70">
        {type.title}
        {type.count === null && ' (could not be counted)'}
      </span>
    </Button>
  );
}

export function RegionData({
  regionId,
  place,
  groups,
}: {
  regionId: string;
  place: TPlace;
  groups: IRegionDataGroup[];
}) {
  const [groupKey, setGroupKey] = useState<string | null>(null);
  const [chosenType, setChosenType] = useState<TExtendedEntitiesTypeDict | null>(null);
  const isSettled = isAllCounted(groups);
  const group =
    groups.find(({ key }) => key === groupKey) ??
    groups.find(({ types }) => !isSettled || totalOf(types) > 0) ??
    groups[0];
  if (!group) return null;

  const { types } = group;
  const isKnown = types.every(isCounted);
  const chosen =
    types.find(({ type, count }) => type === chosenType && count !== 0) ??
    (isKnown ? fullestOf(types) : undefined);

  return (
    <section aria-labelledby="region-world-data" className="flex flex-col gap-4">
      <h2 id="region-world-data" className="text-xl font-semibold text-(--brain-ink)">
        Data in {place}
      </h2>
      <SegmentedTabs
        id="region-world-groups"
        aria-label="Kind of data"
        value={group.key}
        onValueChange={(key) => {
          setGroupKey(key);
          setChosenType(null);
        }}
        segments={groups.map(({ key, title, types: all }) => ({
          value: key,
          testId: `region-world-group-${key}`,
          label: (
            <>
              {title}
              <span className="min-w-[4ch] text-left font-normal opacity-70 tabular-nums">
                {all.every(({ count }) => isNotNil(count)) && formatCount(totalOf(all))}
              </span>
            </>
          ),
        }))}
      />
      <div className="grid grid-cols-2 gap-2 @xl/world:grid-cols-3 @3xl/world:grid-cols-4">
        {types.map((type) => (
          <TypeCard
            key={type.type}
            type={type}
            isChosen={type === chosen}
            onChoose={() => setChosenType(type.type)}
          />
        ))}
      </div>
      {!isSettled && !chosen && <RecordSkeletons hasPicture />}
      {chosen && <RegionRecords key={chosen.type} regionId={regionId} type={chosen} />}
    </section>
  );
}
