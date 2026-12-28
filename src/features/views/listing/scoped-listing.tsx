/**
 * @file The part that all our lists of entities have in common.
 *
 * You give it a kind of data. It looks up which columns and filters that list has, and gives them
 * to the table. If it does not know the kind, it shows a clear error, not an empty page.
 *
 * You will rarely use it directly. Use `DataListing` or `BrowseEntityScope`.
 *
 * @example
 * <ScopedListing dataType={ExtendedEntitiesTypeDict.CellMorphology} Grid={BrowseEntityGrid} />
 */

'use client';

import { WarningOutlined } from '@ant-design/icons';

import { getEntityGridDefinition } from '@/features/data-grid/bindings/entitycore';
import { resolveListingVariant } from '@/features/views/listing/variants/registry';
import { useScopedListing } from '@/features/views/listing/variants/use-scoped-listing';
import { GenericError } from '@/ui/molecules/generic-error';
import { log } from '@/utils/logger';

import type { ComponentType } from 'react';
import type { IBrowseEntityGridProps } from '@/features/data-grid/host/browse-entity-grid';
import type { BrowseEntityScopeProps } from './types';

/**
 * What `DataListing` and `BrowseEntityScope` share: it finds the grid definition of `dataType`,
 * applies the listing's variant and hands both to `Grid`. The two differ only in when that grid
 * loads.
 *
 * Every `dataType` must be in the data-grid's entitycore registry. `registry-coverage.test.ts`
 * checks the types known in advance. A scan-config picker gets its types from a schema at runtime,
 * so a type that is not registered shows an error message here.
 *
 * @param Grid - draws the listing: `BrowseEntityGrid`, loaded with the page or after it
 */
export function ScopedListing({
  Grid,
  ...props
}: BrowseEntityScopeProps & { Grid: ComponentType<IBrowseEntityGridProps> }) {
  const baseDefinition = props.gridDefinitionOverride ?? getEntityGridDefinition(props.dataType);
  // an unknown slug is rejected by the `[variant]` route (`notFound()`), the only one that sets it
  const variant = resolveListingVariant(props.dataType, props.variantSlug);
  // The one place a variant is applied: pinned params, stripped filters, isolated state.
  const scoped = useScopedListing(props, baseDefinition, variant);

  if (!scoped.definition) {
    log('error', `[BrowseEntityScope] no grid definition registered for "${props.dataType}"`);
    return <ListingUnavailable content={`"${props.dataType}" has no grid configuration.`} />;
  }
  return <Grid {...props} {...scoped} definition={scoped.definition} variant={variant} />;
}

function ListingUnavailable({ content }: { content: string }) {
  return (
    <GenericError
      shouldContactSupport
      content={`This listing is not available: ${content}`}
      icon={<WarningOutlined className="fill-current [font-size:inherit]" />}
    />
  );
}
