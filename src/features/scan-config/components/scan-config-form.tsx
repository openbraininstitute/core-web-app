import { useRef, useState } from 'react';

import { ScanConfigGenerationError, ScanConfigGenerationStep } from '@/api/one/utils';
import { useAppNotification } from '@/components/notification';
import { useLowCredits } from '@/features/low-credits';
import { CampaignInfoDialog } from '@/features/scan-config/components/campaign-info/dialog';
import {
  campaignInfoOf,
  infoBlockKey,
  withCampaignInfo,
} from '@/features/scan-config/components/campaign-info/info-block';
import { useGenerateScanConfigCampaign } from '@/features/scan-config/components/hooks/use-generate-scan-config-campaign';
import { coupledCoordinateCount } from '@/features/scan-config/components/scan-mode/scan-dimensions';
import { ScanConfigResultsTab, scanConfigMessages } from '@/features/scan-config/helpers';
import {
  ScanConfigActivity,
  type TScanConfigActivity,
  type TScanConfigTabs,
  type TSupportedEntityTypesForScanConfiguration,
} from '@/features/scan-config/types';
import { useGetConfig, useHasIssues, useSetConfig } from '@/features/scan-config/use-config-store';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { assertErrorMessage } from '@/util/utils';

import type { FormEvent, KeyboardEvent, ReactNode } from 'react';
import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { Config, ConfigSchema, ICampaignInfo } from '@/features/scan-config/types';
import type { TScanConfigWorkflowI18n } from '@/features/scan-config/workflow/types';

const LOW_CREDITS_SUBJECT: Record<TScanConfigActivity, string> = {
  [ScanConfigActivity.Simulate]: 'run the simulation',
  [ScanConfigActivity.Extract]: 'run the extraction',
  [ScanConfigActivity.Process]: 'run the skeletonization',
  [ScanConfigActivity.Build]: 'build the model',
  [ScanConfigActivity.Optimize]: 'run the optimization',
  [ScanConfigActivity.Validate]: 'run the validation',
};

const FAILURE_MESSAGE_KEY: Record<string, string> = {
  [ScanConfigGenerationStep.CoordinateCount]: 'CoordinateCountFailed',
  [ScanConfigGenerationStep.Generation]: 'ScanConfigGenerateGridFailed',
  [ScanConfigGenerationStep.EmptyCampaignId]: 'ScanConfigGenerateGridCampaignIdFailed',
};

/**
 * Enter in a one-line input would submit the form; only the Generate button may do that. React
 * also bubbles here the keys pressed in a modal or picker drawn through a portal, so only an
 * input that belongs to this form is stopped.
 */
function keepEnterFromSubmitting(event: KeyboardEvent<HTMLFormElement>) {
  const { target, currentTarget } = event;
  if (
    event.key === 'Enter' &&
    target instanceof HTMLInputElement &&
    target.form === currentTarget
  ) {
    event.preventDefault();
  }
}

/**
 * The configuration form. Submitting it generates the campaign from the latest config, or, when a
 * campaign exists, clears it to start a new one. `GenerateConfigButton` is its submit button.
 * Where the schema has a `block_info`, the campaign's name and description are asked for first.
 */
export function ScanConfigForm({
  loading,
  campaignId,
  setCampaignId,
  setLoading,
  setTab,
  activity,
  generatedApiUrl,
  entityType,
  campaignEntityType,
  schema,
  i18n,
  resultsTab,
  className,
  children,
}: {
  loading: boolean;
  campaignId: string;
  setCampaignId: (campaignId: string) => void;
  setLoading: (loading: boolean) => void;
  setTab: (tab: TScanConfigTabs) => void;
  activity: TScanConfigActivity;
  generatedApiUrl: string;
  entityType: TSupportedEntityTypesForScanConfiguration;
  campaignEntityType?: TExtendedEntitiesTypeDict;
  schema: ConfigSchema;
  i18n?: TScanConfigWorkflowI18n;
  resultsTab?: TScanConfigTabs;
  className?: string;
  children: ReactNode;
}) {
  const { projectId, virtualLabId } = useWorkspace();
  const hasBlockingErrors = useHasIssues('');
  const getConfig = useGetConfig();
  const setConfig = useSetConfig();
  const infoKey = infoBlockKey(schema);
  const [asking, setAsking] = useState<ICampaignInfo | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const notification = useAppNotification();
  // Generation doesn't consume credits (issue #250): don't gate on balance.
  const { reportError: reportLowCredits, creditsModal } = useLowCredits({
    context: { virtualLabId, projectId },
    subject: scanConfigMessages(activity, i18n).LowCreditsSubject ?? LOW_CREDITS_SUBJECT[activity],
  });

  const generateCampaign = useGenerateScanConfigCampaign({
    ctx: { virtualLabId, projectId },
    activity,
    entityType,
    campaignEntityType,
    onSuccess: (newCampaignId) => {
      setCampaignId(newCampaignId);
      setTab(resultsTab ?? ScanConfigResultsTab[activity]);
    },
    onError: (error) => {
      if (!(error instanceof ScanConfigGenerationError)) {
        notification.error({ message: assertErrorMessage(error) });
        return;
      }
      if (reportLowCredits(error.body)) return;

      notification.error({
        message: scanConfigMessages(activity, i18n)[FAILURE_MESSAGE_KEY[error.step]],
        description:
          error.step === ScanConfigGenerationStep.EmptyCampaignId ? undefined : error.message,
      });
    },
  });

  const generate = (config: Config) => {
    setLoading(true);
    generateCampaign.mutate(
      {
        config,
        generatedApiUrl,
        expectedCoordinateCount: coupledCoordinateCount(config, schema),
      },
      { onSettled: () => setLoading(false) }
    );
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // the dialog's submit bubbles up through its portal
    if (event.target !== event.currentTarget) return;
    if (loading || generateCampaign.isPending || hasBlockingErrors) return;
    if (campaignId) {
      setCampaignId('');
      return;
    }
    if (infoKey) {
      setAsking(campaignInfoOf(getConfig(), infoKey));
      return;
    }
    generate(getConfig());
  };

  const putAwayDialog = () => {
    setAsking(null);
    formRef.current?.querySelector<HTMLButtonElement>('[type="submit"]')?.focus();
  };

  return (
    <form
      ref={formRef}
      aria-label="Configuration"
      className={className}
      noValidate
      onSubmit={onSubmit}
      onKeyDownCapture={keepEnterFromSubmitting}
    >
      {creditsModal}
      {children}
      {asking && infoKey && (
        <CampaignInfoDialog
          initial={asking}
          submitLabel={scanConfigMessages(activity, i18n).Generate ?? 'Generate campaign'}
          onCancel={(typed) => {
            setConfig((config) => withCampaignInfo(config, infoKey, typed));
            putAwayDialog();
          }}
          onDone={(info) => {
            const named = withCampaignInfo(getConfig(), infoKey, info);
            setConfig(named);
            setAsking(null);
            generate(named);
          }}
        />
      )}
    </form>
  );
}
