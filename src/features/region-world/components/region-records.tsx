'use client';

import { ArrowRightOutlined } from '@ant-design/icons';
import { isNotNil } from 'es-toolkit';
import Link from 'next/link';
import { match, P } from 'ts-pattern';

import { getEntityByExtendedType } from '@/entity-configuration/domain/helpers';
import {
  showsThumbnail,
  thumbnailSourceOf,
} from '@/features/logbook/editor/blocks/thumbnail-source';
import { ThumbnailFrom } from '@/features/logbook/types';
import { CARD, RECORDS_SHOWN } from '@/features/region-world/constants';
import { useRegionRecords } from '@/features/region-world/hooks/use-region-data';
import { PreviewThumbnail } from '@/features/thumbnail/preview';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { Button } from '@/ui/molecules/button';
import { PanelState } from '@/ui/molecules/panel-state';
import { PanelStatus } from '@/ui/molecules/panel-state/constants';
import { Skeleton, SkeletonLine } from '@/ui/molecules/skeleton';
import { buildDataUrl } from '@/ui/segments/explore/browse-link-helpers';
import { cn } from '@/utils/css-class';
import { formatCount } from '@/utils/format';
import { resolveExploreDetailsPageUrl } from '@/utils/url-builder';

import type { IRegionDataType, TRegionRecord } from '@/features/region-world/types';

const PICTURE = {
  fill: true,
  className: 'object-contain p-2',
  rootClassName: 'relative h-full w-full',
  loadingClassName: 'bg-none! bg-neutral-1! [&_.ant-skeleton-image-svg]:hidden!',
} as const;

const CARD_LAYOUT = 'flex h-full flex-col gap-2 p-2';
const CARD_PICTURE = 'block h-28 w-full rounded-xl';
const CARD_TITLE = 'min-h-12 px-2 py-1 text-sm';

const RECORD_GRID = 'grid grid-cols-2 gap-2 @xl/world:grid-cols-3';

const PLACEHOLDERS = Array.from({ length: RECORDS_SHOWN }, (_, i) => `record-${i + 1}`);

function RecordPicture({ record }: { record: TRegionRecord }) {
  const source = thumbnailSourceOf(record);
  if (!source) {
    return (
      <span
        className={cn(
          CARD_PICTURE,
          'flex items-center justify-center bg-neutral-1 px-2 text-center text-xs text-primary-9/60'
        )}
      >
        No thumbnail available
      </span>
    );
  }
  return (
    <span className={cn(CARD_PICTURE, 'relative overflow-hidden')}>
      {source.from === ThumbnailFrom.Asset ? (
        <PreviewThumbnail
          entity={record}
          target="assetLabel"
          label={source.asset.label}
          {...PICTURE}
        />
      ) : (
        <PreviewThumbnail entity={record} {...PICTURE} />
      )}
    </span>
  );
}

function RecordSkeleton({ hasPicture }: { hasPicture: boolean }) {
  return (
    <div className={cn(CARD, CARD_LAYOUT)}>
      {hasPicture && <Skeleton as="span" className={cn(CARD_PICTURE, 'bg-neutral-1')} />}
      <span className={cn(CARD_TITLE, 'flex flex-col')}>
        <SkeletonLine boneClassName="w-4/5 bg-neutral-1" />
      </span>
    </div>
  );
}

export function RecordSkeletons({
  count = RECORDS_SHOWN,
  hasPicture,
}: {
  count?: number;
  hasPicture: boolean;
}) {
  return (
    <div aria-hidden className={RECORD_GRID}>
      {PLACEHOLDERS.slice(0, count).map((key) => (
        <RecordSkeleton key={key} hasPicture={hasPicture} />
      ))}
    </div>
  );
}

export function RegionRecords({ regionId, type }: { regionId: string; type: IRegionDataType }) {
  const workspace = useWorkspace();
  const records = useRegionRecords({ regionId, type: type.type });
  const hasPicture = showsThumbnail(getEntityByExtendedType({ type: type.type })?.type);

  return (
    <div className="flex flex-col gap-3">
      {match(records)
        .with({ isPending: true }, () => (
          <RecordSkeletons count={type.count ?? undefined} hasPicture={hasPicture} />
        ))
        .with({ isError: true }, () => (
          <PanelState
            className="text-(--brain-ink)"
            status={PanelStatus.Failed}
            title="These records could not load."
            onRetry={() => void records.refetch()}
          />
        ))
        .with({ data: P.nonNullable }, ({ data }) => (
          <ul className={RECORD_GRID}>
            {data.map((record) => (
              <li key={record.id} className="min-w-0">
                <Link
                  href={resolveExploreDetailsPageUrl({
                    ctx: workspace,
                    entityId: record.id,
                    dataType: type.type,
                  })}
                  data-testid="region-world-record"
                  className={cn(
                    CARD,
                    CARD_LAYOUT,
                    'transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-(--brain-accent)'
                  )}
                >
                  {hasPicture && <RecordPicture record={record} />}
                  <span className={cn(CARD_TITLE, 'line-clamp-2 break-words')}>
                    {record.name || record.id}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ))
        .exhaustive()}
      <Button
        asChild
        rounded
        variant="icon"
        className="self-start border border-(--brain-ink)/20 text-(--brain-ink) hover:border-(--brain-ink)/40 hover:bg-(--brain-ink)/10 hover:text-(--brain-ink) focus-visible:ring-(--brain-accent)/60"
      >
        <Link
          data-testid="region-world-see-all"
          href={buildDataUrl({ ...workspace, extendedType: type.type })}
        >
          See all {type.title}
          {isNotNil(type.count) && ` (${formatCount(type.count)})`}
          <ArrowRightOutlined />
        </Link>
      </Button>
    </div>
  );
}
