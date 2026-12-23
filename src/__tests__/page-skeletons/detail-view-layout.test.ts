import { kebabCase } from 'es-toolkit/compat';
import { match } from 'ts-pattern';
import { describe, expect, it } from 'vitest';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { EntityTypeGroup } from '@/entity-configuration/domain/group';
import { getEntityByExtendedType } from '@/entity-configuration/domain/helpers';
import {
  DataViewSkeleton,
  SimulationViewSkeleton,
} from '@/features/page-skeletons/components/data-skeletons';
import { PageSkeleton } from '@/features/page-skeletons/components/project-page-skeleton';
import { WorkflowConfigureSkeleton } from '@/features/page-skeletons/components/workflow-skeletons';
import { LeftMenuUnsupportedEntityTypes } from '@/ui/layouts/data-view-layout';
import { findScanConfigRegistryByTargetType } from '@/ui/segments/workflows/config';

const FULL_PAGE_TYPES = new Set<string>(LeftMenuUnsupportedEntityTypes);

const types = Object.values(ExtendedEntitiesTypeDict).filter(
  (type) => getEntityByExtendedType({ type })?.detailViewSections || FULL_PAGE_TYPES.has(type)
);

describe('detail page skeleton', () => {
  it('covers the entity types that have a detail page', () => {
    expect(types.length).toBeGreaterThan(20);
  });

  it.each(types)('has the layout the real page of "%s" has', (type) => {
    const isLight =
      getEntityByExtendedType({ type })?.group === EntityTypeGroup.Simulations ||
      Boolean(findScanConfigRegistryByTargetType(type));
    const expected = match({ isFullPage: FULL_PAGE_TYPES.has(type), isLight })
      .with({ isFullPage: true }, () => WorkflowConfigureSkeleton)
      .with({ isLight: true }, () => SimulationViewSkeleton)
      .otherwise(() => DataViewSkeleton);

    expect(PageSkeleton({ segments: ['data', 'view', kebabCase(type), 'id'] }).type).toBe(expected);
  });
});
