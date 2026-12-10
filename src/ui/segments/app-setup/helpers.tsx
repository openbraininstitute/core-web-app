import { isMatching, P } from 'ts-pattern';

import type {
  BootstrapStep,
  BootstrapStepStatus,
  ResolveWorkspaceQuery,
} from '@/api/workspace-manager/gql/graphql';

type WorkspaceRef = { uuid: string; name: string };

/** What the first sign-in screens start from (see `resolve-workspace.ts`). */
export type TResolvedWorkspace = {
  project: WorkspaceRef | null;
  virtualLab: WorkspaceRef | null;
  profile: ResolveWorkspaceQuery['viewer']['profile'];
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

/** The circle's steps, as the server's bootstrap run names them. */
export const WorkspaceBootstrapStep = {
  Identity: 'IDENTITY',
  VirtualLab: 'VIRTUAL_LAB',
  Project: 'PROJECT',
} as const satisfies Record<string, BootstrapStep>;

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
  InProgress: 'IN_PROGRESS',
  Completed: 'COMPLETED',
  Passed: 'PASSED',
  Error: 'ERROR',
  Retryable: 'RETRYABLE',
} as const satisfies Record<string, BootstrapStepStatus>;

export type TWorkspaceBootstrapStepStatus =
  (typeof WorkspaceBootstrapStepStatus)[keyof typeof WorkspaceBootstrapStepStatus];
