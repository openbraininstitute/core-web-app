import { TASK_STATUS_QUERY_KEY_HEAD } from '@/features/task-runner/constants';

import type { WorkspaceContext } from '@/types/common';

const scanRowsPrefix = 'campaign-scan-rows';

export const keyBuilderWorkflowStatus = {
  all: () => [TASK_STATUS_QUERY_KEY_HEAD] as const,
  campaign: (campaignId: string | undefined, context: WorkspaceContext) =>
    [TASK_STATUS_QUERY_KEY_HEAD, { campaignId, context }] as const,
  scanRowsAll: () => [scanRowsPrefix] as const,
  scanRows: (campaignId: string | undefined, context: WorkspaceContext) =>
    [scanRowsPrefix, { campaignId, context }] as const,
  scanRowsByTitle: (title: string | undefined) => [scanRowsPrefix, title] as const,
};
