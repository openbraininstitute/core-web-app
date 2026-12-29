import { snakeCase } from 'es-toolkit/compat';
import { notFound } from 'next/navigation';

import { DATA_LISTING_PROPS } from '@/constants';
import { getEntityByExtendedType } from '@/entity-configuration/domain/helpers';
import { dataListingKey } from '@/features/data-grid/bindings/entitycore/first-rows';
import {
  DATA_BROWSE_ALLOWED_ENTITIES as AllowedEntities,
  DATA_BROWSE_LISTING_PROPS,
} from '@/features/views/listing/data-browse-entities';
import { DataListing } from '@/features/views/listing/data-listing';
import { prefetchFirstRows } from '@/features/views/listing/server';
import { addFirstData, waitForFirstData, wantsFirstData } from '@/query-provider/first-data';
import { HydrateClient } from '@/query-provider/server';
import { AntdStylesFirst } from '@/theme/antd-styles-first';

import type { SearchParams } from 'nuqs/server';
import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { ServerSideComponentProp, WorkspaceContext } from '@/types/common';
import type { KebabCase } from '@/utils/type';

const ROWS_LIMIT_MS = 600;

export default async function Page({
  params,
  searchParams,
}: ServerSideComponentProp<
  WorkspaceContext & { type: KebabCase<TExtendedEntitiesTypeDict> },
  SearchParams
>) {
  const { type, virtualLabId, projectId } = await params;

  const dataType = snakeCase(type) as TExtendedEntitiesTypeDict;
  const entity = getEntityByExtendedType({ type: dataType });
  const isAllowed = AllowedEntities.includes(
    entity?.extendedType as unknown as (typeof AllowedEntities)[number]
  );
  if (!entity || !isAllowed) notFound();

  const listing = { dataType, virtualLabId, projectId };
  const withRows = await wantsFirstData();
  if (withRows) {
    addFirstData(prefetchFirstRows(listing, searchParams));
    await waitForFirstData(ROWS_LIMIT_MS);
  }

  return (
    <HydrateClient streamed={withRows ? [dataListingKey(listing)] : []}>
      <AntdStylesFirst />
      <DataListing {...DATA_LISTING_PROPS} dataType={dataType} {...DATA_BROWSE_LISTING_PROPS} />
    </HydrateClient>
  );
}
