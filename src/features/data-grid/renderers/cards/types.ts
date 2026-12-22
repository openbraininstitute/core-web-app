import type { EntityCoreObjectTypes } from '@/api/entitycore/types';
import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { TVirtualLab } from '@/api/virtual-lab-svc/queries/types';
import type { TWorkspaceSection } from '@/constants';
import type { GridView } from '@/features/data-grid/renderers/cards/constants';

export type TGridView = (typeof GridView)[keyof typeof GridView];

export interface ICardsRendererOptions {
  section: TWorkspaceSection;
  dataType: TExtendedEntitiesTypeDict;
  isPrivate?: (record: EntityCoreObjectTypes) => boolean;
  virtualLabData?: TVirtualLab;
}
