import { z } from 'zod';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';

export const DeleteItemRole = {
  Selected: 'selected',
  Output: 'output',
  Dependent: 'dependent',
  Config: 'config',
  Run: 'run',
} as const;
export type TDeleteItemRole = (typeof DeleteItemRole)[keyof typeof DeleteItemRole];

export const DeleteBlockerKind = {
  Public: 'public',
  WorkflowInput: 'workflow-input',
  UsedByRun: 'used-by-run',
  UsedByEntity: 'used-by-entity',
  NotAllowed: 'not-allowed',
} as const;
export type TDeleteBlockerKind = (typeof DeleteBlockerKind)[keyof typeof DeleteBlockerKind];

export const DeleteFailure = {
  NotFound: 'not-found',
  NotDeletable: 'not-deletable',
  Changed: 'changed',
  Blocked: 'blocked',
  Partial: 'partial',
} as const;
export type TDeleteFailure = (typeof DeleteFailure)[keyof typeof DeleteFailure];

/** entitycore routes of every activity type that can generate or use an entity. */
export const ActivityRoute = {
  TaskActivity: 'task-activity',
  IonChannelModelingExecution: 'ion-channel-modeling-execution',
  SkeletonizationExecution: 'skeletonization-execution',
  SimulationExecution: 'simulation-execution',
  AnalysisNotebookExecution: 'analysis-notebook-execution',
  Validation: 'validation',
  Calibration: 'calibration',
  IonChannelModelingConfigGeneration: 'ion-channel-modeling-config-generation',
  SkeletonizationConfigGeneration: 'skeletonization-config-generation',
  SimulationGeneration: 'simulation-generation',
} as const;
export type TActivityRoute = (typeof ActivityRoute)[keyof typeof ActivityRoute];

export type TNestedEntity = { readonly id: string; readonly type: string };

/** An entity or an activity, with the fields entitycore returns on every read. */
export interface IDeleteNode {
  readonly id: string;
  readonly type: string;
  readonly name?: string | null;
  readonly authorized_public: boolean;
  readonly authorized_project_id: string;
  readonly created_by?: { readonly id: string } | null;
}

export interface IDeleteActivity extends IDeleteNode {
  readonly task_activity_type?: string | null;
  readonly used: readonly TNestedEntity[];
  readonly generated: readonly TNestedEntity[];
}

export interface IDeleteTaskConfig extends IDeleteNode {
  readonly name: string;
  readonly task_config_type: string;
  readonly task_config_generator_id?: string | null;
  readonly inputs: readonly TNestedEntity[];
}

/** The older campaigns that keep their inputs in their own lists. */
export interface IDeleteLegacyCampaign extends IDeleteNode {
  readonly name: string;
  readonly input_recordings?: readonly TNestedEntity[];
  readonly input_meshes?: readonly TNestedEntity[];
}

/** An entity that points at an item of the set through a foreign key or a derivation. */
export type TDeleteReferrer = {
  readonly itemId: string;
  readonly node: TNestedEntity & { readonly name?: string | null };
};

/** Everything the server reads to work out a plan; {@link buildDeletePlan} turns it into one. */
export interface IDeleteFacts {
  readonly entity: IDeleteNode;
  /** the detail page's own label for the entity, e.g. "E-model validation" for its task result */
  readonly entityTypeLabel: string;
  readonly runs: readonly IDeleteActivity[];
  readonly outputs: readonly IDeleteNode[];
  readonly dependents: readonly IDeleteNode[];
  readonly configs: readonly IDeleteTaskConfig[];
  readonly conversionConfigs: readonly IDeleteTaskConfig[];
  readonly conversionRuns: readonly IDeleteActivity[];
  readonly legacyCampaigns: readonly IDeleteLegacyCampaign[];
  readonly usingActivities: readonly IDeleteActivity[];
  readonly referrers: readonly TDeleteReferrer[];
  readonly userId: string | null;
  readonly isProjectAdmin: boolean;
}

export type TDeleteItem = {
  readonly id: string;
  readonly type: string;
  readonly typeLabel: string;
  readonly name: string;
  readonly role: TDeleteItemRole;
};

export type TDeleteBlocker = {
  readonly kind: TDeleteBlockerKind;
  readonly entityId: string;
  readonly entityName: string;
  readonly entityTypeLabel: string;
  /** what blocks it: the workflow, the run or the entity that uses it */
  readonly byName?: string;
  readonly byTypeLabel?: string;
};

export type TDeletePlan = {
  readonly id: string;
  readonly type: string;
  readonly typeLabel: string;
  readonly name: string;
  readonly items: readonly TDeleteItem[];
  readonly blocker: TDeleteBlocker | null;
  /** names of the workflows whose runs are deleted; the workflows themselves stay */
  readonly keptWorkflows: readonly string[];
};

export type TDeletePlanResult =
  | { readonly ok: true; readonly plan: TDeletePlan }
  | {
      readonly ok: false;
      readonly reason: typeof DeleteFailure.NotFound | typeof DeleteFailure.NotDeletable;
    };

export type TDeleteResult =
  | { readonly ok: true; readonly deleted: readonly TDeleteItem[] }
  | {
      readonly ok: false;
      readonly reason: typeof DeleteFailure.NotFound | typeof DeleteFailure.NotDeletable;
    }
  | {
      readonly ok: false;
      readonly reason: typeof DeleteFailure.Changed | typeof DeleteFailure.Blocked;
      readonly plan: TDeletePlan;
    }
  | {
      readonly ok: false;
      readonly reason: typeof DeleteFailure.Partial;
      readonly deleted: readonly TDeleteItem[];
      readonly remaining: readonly TDeleteItem[];
    };

export const DeletePlanInputSchema = z.object({
  extendedType: z.enum(ExtendedEntitiesTypeDict),
  id: z.uuid(),
  virtualLabId: z.uuid(),
  projectId: z.uuid(),
});
export type TDeletePlanInput = z.infer<typeof DeletePlanInputSchema>;

export const DeleteInputSchema = DeletePlanInputSchema.extend({
  confirmedIds: z.array(z.uuid()).max(1000),
});
export type TDeleteInput = z.infer<typeof DeleteInputSchema>;
