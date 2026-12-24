'use client';

import { ArrowRightOutlined } from '@ant-design/icons';
import Link from 'next/link';
import { match, P } from 'ts-pattern';

import { thumbnailSourceOf } from '@/features/logbook/editor/blocks/thumbnail-source';
import { ThumbnailFrom } from '@/features/logbook/types';
import { RECORDS_SHOWN } from '@/features/region-world/constants';
import { useRegionRecords } from '@/features/region-world/hooks/use-region-data';
import { PreviewThumbnail } from '@/features/thumbnail/preview';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { Button } from '@/ui/molecules/button';
import { PanelState } from '@/ui/molecules/panel-state';
import { PanelStatus } from '@/ui/molecules/panel-state/constants';
import { Skeleton } from '@/ui/molecules/skeleton';
import { buildDataUrl } from '@/ui/segments/explore/browse-link';
import { formatCount } from '@/utils/format';
import { resolveExploreDetailsPageUrl } from '@/utils/url-builder';

import type { IEntity } from '@/features/logbook/types';
import type { IRegionDataType, IRegionRecord } from '@/features/region-world/types';

const PICTURE = {
  fill: true,
  className: 'object-contain p-2',
  rootClassName: 'relative h-full w-full',
} as const;

const PLACEHOLDERS = Array.from({ length: RECORDS_SHOWN }, (_, i) => `record-${i + 1}`);

function RecordPicture({ record }: { record: IRegionRecord }) {
  const source = thumbnailSourceOf(record as unknown as IEntity);
  if (!source) return null;
  return (
    <span className="relative block h-28 w-full overflow-hidden rounded-xl bg-white">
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

export function RegionRecords({ regionId, type }: { regionId: string; type: IRegionDataType }) {
  const workspace = useWorkspace();
  const records = useRegionRecords({ regionId, type: type.type });

  return (
    <div className="flex flex-col gap-3">
      {match(records)
        .with({ isPending: true }, () => (
          <div aria-hidden className="grid grid-cols-2 gap-2 @xl/world:grid-cols-3">
            {PLACEHOLDERS.slice(0, type.count).map((key) => (
              <Skeleton key={key} className="h-20 rounded-2xl bg-(--brain-ink)/10" />
            ))}
          </div>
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
          <ul className="grid grid-cols-2 gap-2 @xl/world:grid-cols-3">
            {data.map((record) => (
              <li key={record.id} className="min-w-0">
                <Link
                  href={resolveExploreDetailsPageUrl({
                    ctx: workspace,
                    entityId: record.id,
                    dataType: type.type,
                  })}
                  data-testid="region-world-record"
                  className="flex h-full flex-col gap-2 rounded-2xl border border-(--brain-ink)/12 bg-(--brain-ink)/5 p-2 text-(--brain-ink) transition-colors duration-150 hover:border-(--brain-ink)/35 hover:bg-(--brain-ink)/10 hover:text-(--brain-ink) focus-visible:outline-2 focus-visible:outline-(--brain-accent)"
                >
                  <RecordPicture record={record} />
                  <span className="line-clamp-2 px-2 py-1 text-sm break-words">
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
          {type.count !== undefined && ` (${formatCount(type.count)})`}
          <ArrowRightOutlined />
        </Link>
      </Button>
    </div>
  );
}
