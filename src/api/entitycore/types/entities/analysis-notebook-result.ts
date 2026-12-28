import type {
  EntityAuthorization,
  EntityCoreBaseAsset,
  EntityCoreIdentifiableNamed,
  EntityCoreOwnership,
  EntityCoreType,
  IContributor,
  Timestamps,
} from '@/api/entitycore/types/shared/global';
import type {
  ContributionFilter,
  IDFilter,
  IlikeSearchFilter,
  PaginationFilter,
  SharedFilter,
  TimestampsFilter,
} from '@/api/entitycore/types/shared/request';

export interface IAnalysisNotebookResult
  extends EntityCoreIdentifiableNamed,
    Timestamps,
    EntityCoreBaseAsset,
    EntityAuthorization,
    EntityCoreType,
    EntityCoreOwnership {
  description: string;
  contributions?: Array<IContributor> | null;
}

export type TAnalysisNotebookResultFilter = Partial<
  IDFilter &
    TimestampsFilter &
    ContributionFilter &
    PaginationFilter &
    SharedFilter &
    IlikeSearchFilter
>;

export type TAnalysisNotebookResultUpdate = Partial<
  Pick<IAnalysisNotebookResult, 'name' | 'description' | 'lifecycle_status'>
>;
