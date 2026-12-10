import { isMatching, P } from 'ts-pattern';

import { tryCatch } from '@/api/utils';
import { getMe, getProfile, getRecentWorkspace } from '@/api/workspace-manager/queries/viewer';
import { getVirtualLabProjects } from '@/api/workspace-manager/queries/virtual-lab';

import type {
  TProfile,
  TProject,
  TRecentWorkspace,
  TVirtualLabWithCourse,
} from '@/api/workspace-manager/types/schema';

export type TResolvedWorkspace = {
  project: TProject | null;
  virtualLab: TVirtualLabWithCourse | null;
  profile: TProfile | null;
};

export const resolveWorkspace = async (): Promise<
  TResolvedWorkspace & { recentWorkspace: TRecentWorkspace | null }
> => {
  const [virtualLabResult, profileResult, recentWorkspaceResult] = await Promise.all([
    tryCatch(getMe()),
    tryCatch(getProfile()),
    tryCatch(getRecentWorkspace()),
  ]);
  const virtualLab = virtualLabResult.data ?? null;
  const projects = virtualLab
    ? (await tryCatch(getVirtualLabProjects({ virtualLabId: virtualLab.uuid, limit: 1 }))).data
    : null;

  return {
    recentWorkspace: recentWorkspaceResult.data ?? null,
    project: projects?.items[0] ?? null,
    virtualLab,
    profile: profileResult.data ?? null,
  };
};

export const hasNoVirtualLab = isMatching({
  virtualLab: P.nullish,
});

export const hasNoProject = isMatching({
  project: P.nullish,
});

export const isAccountPayload = isMatching({
  name: P.string,
  first_name: P.string,
  last_name: P.string,
  entity: P.string,
});

export const isCustomizationPayload = isMatching({
  virtualLabId: P.string,
  virtualLabName: P.string,
  projectName: P.string,
  projectId: P.string,
});

export const WizardSteps = {
  Identity: 'identity',
  Provision: 'provision',
  Customization: 'customization',
} as const;

export type TWizardSteps = (typeof WizardSteps)[keyof typeof WizardSteps];

export const WorkspaceBootstrapStep = {
  Identity: 'identity',
  VirtualLab: 'virtual-lab',
  Project: 'project',
} as const;

export const WorkspaceBootstrap = [
  { step: WorkspaceBootstrapStep.Identity, message: 'Your account ...', progress: 33 },
  {
    step: WorkspaceBootstrapStep.VirtualLab,
    message: 'Setting up your Virtual Lab ...',
    progress: 66,
  },
  {
    step: WorkspaceBootstrapStep.Project,
    message: 'Initializing your first project ...',
    progress: 100,
  },
] as const;

export type TWorkspaceBootstrapStep = (typeof WorkspaceBootstrap)[number]['step'];

export const WorkspaceBootstrapStepStatus = {
  InProgress: 'in_progress',
  Completed: 'completed',
  Passed: 'passed',
  Error: 'error',
  Retryable: 'retryable',
} as const;

export type TWorkspaceBootstrapStepStatus =
  (typeof WorkspaceBootstrapStepStatus)[keyof typeof WorkspaceBootstrapStepStatus];
