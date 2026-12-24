'use client';

import { useState } from 'react';

import { RegionRecords } from '@/features/region-world/components/region-records';
import { isCounted, splitByContent, totalOf } from '@/features/region-world/helpers';
import { Button } from '@/ui/molecules/button';
import { Skeleton } from '@/ui/molecules/skeleton';
import { SegmentedTabs } from '@/ui/molecules/tabs/segmented-tabs';
import { cn } from '@/utils/css-class';
import { formatCount } from '@/utils/format';

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { IRegionDataGroup, IRegionDataType } from '@/features/region-world/types';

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
      data-testid={`region-world-type-${type.type}`}
      onClick={onChoose}
      className={cn(
        'h-auto flex-col items-start gap-0.5 rounded-2xl border border-(--brain-ink)/12 bg-(--brain-ink)/5 px-4 py-3 text-left whitespace-normal text-(--brain-ink)',
        'hover:border-(--brain-ink)/35 hover:bg-(--brain-ink)/10 active:scale-[0.98] focus-visible:ring-(--brain-accent)/60',
        isChosen && 'border-(--brain-ink) bg-(--brain-ink)/15 hover:border-(--brain-ink)'
      )}
    >
      <span className="text-2xl font-semibold tabular-nums">
        {isCounted(type) ? (
          (type.count !== undefined && formatCount(type.count)) || '–'
        ) : (
          <Skeleton as="span" className="my-1.5 block h-5 w-12 bg-(--brain-ink)/20" />
        )}
      </span>
      <span className="text-sm font-normal text-(--brain-ink)/75">
        {type.title}
        {type.isFailed && ' (could not be counted)'}
      </span>
    </Button>
  );
}

/** What the region holds, by kind of data; a chosen kind shows its newest records. */
export function RegionData({ regionId, groups }: { regionId: string; groups: IRegionDataGroup[] }) {
  const [groupKey, setGroupKey] = useState<string>(groups[0]?.key ?? '');
  const [chosenType, setChosenType] = useState<TExtendedEntitiesTypeDict | null>(null);
  const group = groups.find(({ key }) => key === groupKey) ?? groups[0];
  if (!group) return null;

  const { filled, empty } = splitByContent(group.types);
  const chosen = filled.find(({ type }) => type === chosenType) ?? filled[0];
  const isKnown = group.types.every(isCounted);

  return (
    <section aria-labelledby="region-world-data" className="flex flex-col gap-4">
      <h2 id="region-world-data" className="text-xl font-semibold text-(--brain-ink)">
        Data in this region
      </h2>
      <SegmentedTabs
        id="region-world-groups"
        aria-label="Kind of data"
        value={group.key}
        onValueChange={(key) => {
          setGroupKey(key);
          setChosenType(null);
        }}
        segments={groups.map(({ key, title, types }) => ({
          value: key,
          testId: `region-world-group-${key}`,
          label: (
            <>
              {title}
              {types.every(isCounted) && (
                <span className="font-normal opacity-70 tabular-nums">
                  {formatCount(totalOf(types))}
                </span>
              )}
            </>
          ),
        }))}
      />
      {filled.length > 0 && (
        <div className="grid grid-cols-2 gap-2 @xl/world:grid-cols-3 @3xl/world:grid-cols-4">
          {filled.map((type) => (
            <TypeCard
              key={type.type}
              type={type}
              isChosen={isKnown && type === chosen}
              onChoose={() => setChosenType(type.type)}
            />
          ))}
        </div>
      )}
      {isKnown && empty.length > 0 && (
        <p className="text-sm text-(--brain-ink)/60">
          Nothing here yet for: {empty.map(({ title }) => title).join(', ')}.
        </p>
      )}
      {isKnown && chosen && <RegionRecords key={chosen.type} regionId={regionId} type={chosen} />}
    </section>
  );
}
