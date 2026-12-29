'use client';

import { notFound } from 'next/navigation';
import { use } from 'react';

import { ScanConfigWorkflowConfigurePage } from '@/features/scan-config/workflow/page-template';
import { ScanConfigEntitySourceMode } from '@/features/scan-config/workflow/types';
import { getWorkflow } from '@/ui/segments/workflows/config/helpers';
import { resolveExtendedTypeFromPathParamUrl } from '@/utils/url-builder';

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { ServerSideComponentProp, WorkspaceContext } from '@/types/common';
import type { TActivityValue } from '@/ui/segments/workflows/config/types';
import type { KebabCase } from '@/utils/type';

type ConfigurePageSearchParams = {
  origin?: string;
  [key: string]: string | string[] | undefined;
};

/**
 * Per-activity catch-all: `/workflows/{activity}/configure/[type]/[id]`
 * `[type]` = kebab `targetType` from the hub; `[id]` = workflow session id (`wf_…`).
 */
export function makeActivityScanConfigConfigureCatchAllPage(activity: TActivityValue) {
  function Page(
    props: ServerSideComponentProp<
      WorkspaceContext & { type: string; id: string },
      ConfigurePageSearchParams
    >
  ) {
    const resolvedParams = use(props.params);
    const { type: typeParam } = resolvedParams;
    const { type: targetType } = resolveExtendedTypeFromPathParamUrl({
      pathParam: typeParam as KebabCase<TExtendedEntitiesTypeDict>,
    });

    const workflow = getWorkflow({ activity, targetType });

    if (!workflow?.isScanConfig || !workflow.scanConfig) {
      notFound();
    }

    const { definition, schemaName, configureBinding } = workflow.scanConfig;

    if (definition.entity.mode === ScanConfigEntitySourceMode.StaticType) {
      notFound();
    }

    return (
      <ScanConfigWorkflowConfigurePage
        definition={definition}
        scanConfig={{ configureBinding, schemaName }}
        {...props}
      />
    );
  }

  Page.displayName = `ActivityScanConfigConfigureCatchAllPage__${activity}`;
  return Page;
}
