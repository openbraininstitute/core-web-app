'use client';

import { LoadingOutlined, WarningFilled } from '@ant-design/icons';
import { useRouter } from '@bprogress/next';
import { Tooltip } from 'antd';
import { useParams, usePathname } from 'next/navigation';
import { useState } from 'react';

import { useAppNotification } from '@/components/notification';
import { isLegacyMigratedEmodel } from '@/entity-configuration/domain/optimization/legacy-migrated-emodels';
import { useFlags } from '@/features/feature-flags';
import { generateButtonClass } from '@/features/scan-config/components/shared/box-class';
import {
  ScanConfigCampaignOriginActionDict,
  scanConfigMessages,
} from '@/features/scan-config/helpers';
import { ScanConfigActivity } from '@/features/scan-config/types';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import {
  resolveWorkflowConfigureHrefForEntity,
  WorkflowConfigureOutcomeDict,
} from '@/ui/segments/workflows/config/entity-entry';
import { WorkflowBlockedActionTooltip } from '@/ui/segments/workflows/elements/workflow-blocked-action-tooltip';
import { cn } from '@/utils/css-class';

import type { TScanConfigActivity } from '@/features/scan-config/types';
import type { TScanConfigWorkflowI18n } from '@/features/scan-config/workflow/types';

/**
 * Reopens a read-only campaign as a new, editable duplicate in the workflows editor — the same
 * `?origin=<id>&mode=duplicate` flow the workflow activities table's "Duplicate" row action uses.
 */
export default function GenerateNewCampaignButton({
  campaignId,
  singleScanId,
  activity,
  i18n,
  blockReason,
}: {
  campaignId: string;
  /** a specific single-coordinate config to duplicate from instead of the campaign itself */
  singleScanId?: string;
  activity: TScanConfigActivity;
  i18n?: TScanConfigWorkflowI18n;
  blockReason?: string;
}) {
  const router = useRouter();
  const flags = useFlags();
  const { virtualLabId, projectId } = useWorkspace();
  const { error: notifyError } = useAppNotification();
  const [loading, setLoading] = useState(false);
  const disabled = Boolean(blockReason) || loading;
  // The data-view route (`.../data/view/[type]/[id]/[section]`) puts the viewed entity's own id
  // here; reading it directly, rather than threading it down through scan-config's props, keeps
  // this one-off warning self-contained to this button. The near-identical workflows-view route
  // (`.../workflows/(data)/view/[type]/[id]/[section]`) can render this same button for the same
  // e-model, but the warning is data-view only, so it's gated on the path too.
  const pathname = usePathname();
  const { id: viewedEntityId } = useParams<{ id?: string }>();
  const showLegacyMigrationWarning =
    !!pathname?.includes('/data/view/') &&
    activity === ScanConfigActivity.Optimize &&
    isLegacyMigratedEmodel(viewedEntityId);

  const onClick = () => {
    if (disabled) return;

    setLoading(true);
    void resolveWorkflowConfigureHrefForEntity({
      entityId: singleScanId ?? campaignId,
      workspace: { virtualLabId, projectId },
      flags,
      mode: ScanConfigCampaignOriginActionDict.Duplicate,
    })
      .then((result) => {
        if (result.outcome === WorkflowConfigureOutcomeDict.Resolved) {
          router.push(result.href);
          return;
        }

        notifyError({
          message: 'Could not generate a new campaign',
          description:
            result.outcome === WorkflowConfigureOutcomeDict.LifecycleBlocked
              ? result.reason
              : 'No workflow configuration could be opened for this campaign.',
        });
      })
      .catch(() => {
        notifyError({ message: 'Could not generate a new campaign' });
      })
      .finally(() => setLoading(false));
  };

  return (
    <WorkflowBlockedActionTooltip reason={blockReason} fullWidth side="top" align="center">
      <button
        type="button"
        data-testid="scan-config-generate-new-campaign"
        className={cn(generateButtonClass(disabled), blockReason && 'pointer-events-none')}
        onClick={onClick}
        disabled={disabled}
      >
        <div className="flex items-center justify-between gap-5">
          {scanConfigMessages(activity, i18n).New ?? 'New campaign'}
          {showLegacyMigrationWarning && (
            <Tooltip title="This e-model's campaign was reconstructed from its original optimisation export, not captured live, so the underlying e-feature data may be incomplete. A new optimisation run may not reproduce the original e-model's result.">
              <WarningFilled
                className="text-yellow-400!"
                data-testid="scan-config-generate-new-campaign-legacy-warning"
              />
            </Tooltip>
          )}
          {loading && <LoadingOutlined />}
        </div>
      </button>
    </WorkflowBlockedActionTooltip>
  );
}
