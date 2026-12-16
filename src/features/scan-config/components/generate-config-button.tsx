import { LoadingOutlined } from '@ant-design/icons';

import { generateButtonClass } from '@/features/scan-config/components/shared/box-class';
import { scanConfigMessages } from '@/features/scan-config/helpers';
import { useHasIssues } from '@/features/scan-config/use-config-store';
import { WorkflowBlockedActionTooltip } from '@/ui/segments/workflows/elements/workflow-blocked-action-tooltip';
import { cn } from '@/utils/css-class';

import type { TScanConfigActivity } from '@/features/scan-config/types';
import type { TScanConfigWorkflowI18n } from '@/features/scan-config/workflow/types';

/** The submit button of `ScanConfigForm`: "Generate", or "New" once a campaign exists. */
export default function GenerateConfigButton({
  loading,
  campaignId,
  activity,
  i18n,
  blockReason,
}: {
  loading: boolean;
  campaignId: string;
  activity: TScanConfigActivity;
  i18n?: TScanConfigWorkflowI18n;
  blockReason?: string;
}) {
  const hasBlockingErrors = useHasIssues('');
  const disabled = Boolean(blockReason) || hasBlockingErrors || loading;

  return (
    <WorkflowBlockedActionTooltip reason={blockReason} fullWidth side="top" align="center">
      <button
        type="submit"
        data-testid="scan-config-submit"
        className={cn(generateButtonClass(disabled), blockReason && 'pointer-events-none')}
        disabled={disabled}
      >
        <div className="flex justify-between gap-5">
          {!campaignId
            ? (scanConfigMessages(activity, i18n).Generate ?? 'Generate campaign')
            : (scanConfigMessages(activity, i18n).New ?? 'New campaign')}
          {loading && <LoadingOutlined />}
        </div>
      </button>
    </WorkflowBlockedActionTooltip>
  );
}
