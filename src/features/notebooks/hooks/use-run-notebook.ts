'use client';

import { useQuery as useApolloQuery } from '@apollo/client/react';
import { type RemixiconComponentType, RiPlayFill } from '@remixicon/react';
import {
  useIsMutating,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { match } from 'ts-pattern';

import { getAsset } from '@/api/entitycore/selectors/assets';
import { AssetLabel } from '@/api/entitycore/types/shared/global';
import { NotebookLabDocument } from '@/api/workspace-manager/gql/graphql';
import { useAppNotification } from '@/components/notification';
import { config } from '@/config';
import { useLowCredits } from '@/features/low-credits';
import {
  hubLink,
  notebookErrorMessage,
  openHubTab,
  reusableSessionNumber,
} from '@/features/notebooks/helpers';
import {
  HubTabOutcome,
  SessionPanelMode,
  type TSessionActivityQuery,
  type TSessionPanelMode,
  type TSessionPanelProps,
} from '@/features/notebooks/types';
import {
  getNotebookProfiles,
  getNotebookSessionActivity,
  type INotebookTemplateRef,
  listNotebookSessions,
  openNotebookSession,
  startNotebookSession,
  stopNotebookSession,
} from '@/services/notebooks';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { keyBuilder } from '@/ui/use-query-keys/workspace';

import type { IAsset } from '@/api/entitycore/types/shared/global';
import type { NotebookLabQuery } from '@/api/workspace-manager/gql/graphql';

export type NotebookLab = NonNullable<NotebookLabQuery['virtualLab']>;

/** The current lab's compute cell and course; a cache hit once any notebook screen read it. */
export function useNotebookLab(enabled = true): NotebookLab | undefined {
  const { virtualLabId } = useWorkspace();
  const { data } = useApolloQuery(NotebookLabDocument, {
    variables: { uuid: virtualLabId },
    skip: !virtualLabId || !enabled,
  });
  return data?.virtualLab ?? undefined;
}

export type NotebookRunTarget = {
  key: string;
  label: string;
  /** overrides the virtual lab's compute cell (dev-only cloud targets) */
  cloud?: string;
  /** brand/run icon */
  Icon: RemixiconComponentType;
  hideInProduction?: boolean;
};

const DEV_DEPLOYMENTS = ['local', 'preview', 'development'];

const DEFAULT_RUN_TARGET: NotebookRunTarget = {
  key: 'default',
  label: 'Run notebook',
  Icon: RiPlayFill,
  hideInProduction: false,
};
const DEV_RUN_TARGETS: NotebookRunTarget[] = [];

/**
 * Run targets visible for the given deployment: always the default, plus any dev-only
 * targets in dev/preview/local deployments.
 */
export function buildRunTargets(deploymentEnv: string): NotebookRunTarget[] {
  return [DEFAULT_RUN_TARGET, ...(DEV_DEPLOYMENTS.includes(deploymentEnv) ? DEV_RUN_TARGETS : [])];
}

/**
 * Shared "Run notebook" behaviour for the table-less notebook surfaces (mini-detail drawer and
 * detail action rail): launches the `jupyter_notebook` asset on JupyterHub. `openJupyterHub` opens a bare
 * JupyterHub session (used by the Results "Open notebook" action).
 */
export function useNotebookProfiles(enabled = true) {
  const { data } = useQuery({
    queryKey: ['notebook-profiles'],
    queryFn: () => getNotebookProfiles(),
    enabled,
    staleTime: 5 * 60 * 1000,
    select: (response) => ({
      profiles: response.profiles ?? [],
      defaultProfile: response.default_profile ?? null,
    }),
  });
  return data ?? { profiles: [], defaultProfile: null };
}

type TLaunchVariables = {
  /** Run target that started the launch; unset for a bare JupyterHub. */
  targetKey?: string;
  profile?: string;
  template?: INotebookTemplateRef;
  /** Compute cell to start in instead of the virtual lab's own. */
  cloud?: string;
  /** Open a running or starting session instead of starting one (course students). */
  reuseExisting?: boolean;
  sessionNumber?: number;
};

const LAUNCH_FAILED = 'Failed to open JupyterHub';
const NOTIFICATION_PLACEMENT = 'topRight';

/** Sessions of the current project plus the actions to start, open and stop them. */
export function useJupyterHubSessions({
  cloud,
  enabled = true,
}: {
  cloud: string | undefined;
  enabled?: boolean;
}) {
  const { virtualLabId, projectId } = useWorkspace();
  const queryClient = useQueryClient();
  const notification = useAppNotification();
  const { reportError: reportLowCredits, creditsModal } = useLowCredits({
    subject: 'run the notebook',
  });

  const scope = { vlabId: virtualLabId, projectId, cloud: cloud ?? '' };
  const launchKey = keyBuilder.launchNotebookSession({ virtualLabId, projectId });
  const stopKey = keyBuilder.stopNotebookSession({ virtualLabId, projectId });

  const sessionsQuery = {
    queryKey: keyBuilder.notebookSessions({ virtualLabId, projectId, cloud: scope.cloud }),
    queryFn: () => listNotebookSessions(scope),
    enabled: enabled && Boolean(virtualLabId) && Boolean(projectId) && Boolean(cloud),
  };

  const refreshSessions = () =>
    queryClient.invalidateQueries({
      queryKey: keyBuilder.projectNotebookSessions({ virtualLabId, projectId }),
    });

  const reportError = (error: unknown, fallback: string) => {
    if (reportLowCredits(error)) return;
    notification.error({
      message: notebookErrorMessage(error, fallback),
      key: 'notebook-error',
      placement: NOTIFICATION_PLACEMENT,
    });
  };

  const sessionToOpen = async ({
    sessionNumber,
    reuseExisting,
    cloud: override,
  }: TLaunchVariables) => {
    if (sessionNumber !== undefined) return sessionNumber;
    if (!reuseExisting || override) return null;
    const { sessions } = await queryClient.fetchQuery({ ...sessionsQuery, staleTime: 0 });
    return reusableSessionNumber(sessions);
  };

  const showLaunched = ({ started, url }: { started: boolean; url: string }) =>
    match(openHubTab(url))
      .with(HubTabOutcome.Invalid, () => reportError(null, LAUNCH_FAILED))
      .with(HubTabOutcome.Blocked, () =>
        notification.info({
          message: started ? 'Notebook starting' : 'Your session is ready',
          description: hubLink(url),
          duration: 0,
          key: 'notebook-started-successfully',
          placement: NOTIFICATION_PLACEMENT,
        })
      )
      .with(HubTabOutcome.Opened, () => {
        if (!started) return;
        notification.success({
          message: 'Notebook starting',
          key: 'notebook-started-successfully',
          placement: NOTIFICATION_PLACEMENT,
        });
      })
      .exhaustive();

  const launchMutation = useMutation({
    mutationKey: launchKey,
    mutationFn: async (variables: TLaunchVariables) => {
      const launchScope = { ...scope, cloud: variables.cloud ?? scope.cloud };
      const existing = await sessionToOpen(variables);
      if (existing !== null) {
        const response = await openNotebookSession(existing, {
          ...launchScope,
          template: variables.template,
        });
        return { started: false, url: response.url };
      }
      const response = await startNotebookSession({
        ...launchScope,
        profile: variables.profile,
        template: variables.template,
      });
      return { started: true, url: response.url };
    },
    onSuccess: showLaunched,
    onError: (error) => reportError(error, LAUNCH_FAILED),
    onSettled: () => refreshSessions(),
  });

  const stopMutation = useMutation({
    mutationKey: stopKey,
    mutationFn: (sessionNumber: number) => stopNotebookSession(sessionNumber, scope),
    onError: (error) => reportError(error, 'Failed to stop the session'),
    onSettled: () => refreshSessions(),
  });

  const launchBusy = useIsMutating({ mutationKey: launchKey }) > 0;

  const stoppingSessions = useMutationState({
    filters: { mutationKey: stopKey, status: 'pending' },
    select: (mutation) => mutation.state.variables as number,
  });

  async function launch(variables: TLaunchVariables = {}) {
    if (!(variables.cloud ?? cloud)) return;
    if (queryClient.isMutating({ mutationKey: launchKey }) > 0) return;
    await launchMutation.mutateAsync(variables).catch(() => undefined);
  }

  async function stop(sessionNumber: number) {
    if (!cloud) return;
    const alreadyStopping = queryClient
      .getMutationCache()
      .findAll({ mutationKey: stopKey, status: 'pending' })
      .some((mutation) => mutation.state.variables === sessionNumber);
    if (alreadyStopping) return;
    await stopMutation.mutateAsync(sessionNumber).catch(() => undefined);
  }

  const activityQuery: TSessionActivityQuery = (sessionNumber) => ({
    queryKey: keyBuilder.notebookSessionActivity({
      virtualLabId,
      projectId,
      cloud: scope.cloud,
      sessionNumber,
    }),
    queryFn: () => getNotebookSessionActivity(sessionNumber, scope),
    enabled: sessionsQuery.enabled,
  });

  const panelFor = (
    mode: TSessionPanelMode,
    onOpenSession: (sessionNumber: number) => void
  ): TSessionPanelProps => ({
    mode,
    sessionsQuery,
    stoppingSessions,
    onOpenSession,
    onStopSession: stop,
    activityQuery,
  });

  const openJupyterHub = (
    options: Pick<TLaunchVariables, 'profile' | 'reuseExisting' | 'sessionNumber'> = {}
  ) => launch(options);

  return {
    panel: panelFor(SessionPanelMode.Hub, (sessionNumber) => openJupyterHub({ sessionNumber })),
    panelFor,
    launch,
    openJupyterHub,
    /** Variables of the launch this hook started, while it runs. */
    pendingLaunch: launchMutation.isPending ? launchMutation.variables : undefined,
    /** True while any launch in the project runs, from any menu. */
    launchBusy,
    creditsModal,
  };
}

export function useRunNotebook({
  id,
  assets,
  enabled = true,
}: {
  id: string;
  assets: IAsset[];
  enabled?: boolean;
}) {
  const virtualLabData = useNotebookLab(enabled);

  const { profiles, defaultProfile } = useNotebookProfiles(enabled);
  const hub = useJupyterHubSessions({ cloud: virtualLabData?.computeCell?.toLowerCase(), enabled });

  const runTargets = buildRunTargets(config.DEPLOYMENT_ENV);

  const asset = getAsset({ assets, label: AssetLabel.jupyter_notebook }).getOneOrNull();
  const template: INotebookTemplateRef | undefined = asset
    ? { id, filename: asset.path }
    : undefined;

  const runningTarget = hub.pendingLaunch?.targetKey ?? null;

  function run({
    target = DEFAULT_RUN_TARGET,
    profile,
    reuseExisting = false,
    sessionNumber,
  }: {
    target?: NotebookRunTarget;
    profile?: string;
    reuseExisting?: boolean;
    sessionNumber?: number;
  } = {}) {
    if (!template || !virtualLabData) return;
    return hub.launch({
      targetKey: target.key,
      profile,
      template,
      reuseExisting,
      sessionNumber,
      cloud: target.cloud,
    });
  }

  return {
    run,
    runTargets,
    runningTarget,
    running: runningTarget !== null,
    launchBusy: hub.launchBusy,
    creditsModal: hub.creditsModal,
    profiles,
    defaultProfile,
    virtualLabData,
    runSessionPanel: template
      ? hub.panelFor(SessionPanelMode.Notebook, (sessionNumber) => run({ sessionNumber }))
      : hub.panel,
  };
}
