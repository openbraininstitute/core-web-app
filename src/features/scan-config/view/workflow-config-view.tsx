'use client';

import { useMemo } from 'react';

import { createConfigValidator } from '@/features/scan-config/components/hooks';
import { useObioneJsonSchema } from '@/features/scan-config/components/hooks/schema';
import { useScanConfiguration } from '@/features/scan-config/components/hooks/use-scan-configuration';
import {
  ScanConfigCampaignOriginActionDict,
  toScanConfigForm,
} from '@/features/scan-config/helpers';
import { ScanConfigTemplate } from '@/features/scan-config/template';
import { JsonView } from '@/ui/segments/detail-view/json-view';
import { cn } from '@/utils/css-class';

import type { TViewVariant } from '@/constants';
import type { Config, TScanConfigActivity } from '@/features/scan-config/types';
import type { Json } from '@/ui/segments/detail-view/json-view';
import type { TScanConfigRegistryConfig } from '@/ui/segments/workflows/config/scan-config-binding';

import styles from './workflow-config-view.module.css';

type Props = {
  scanConfig: TScanConfigRegistryConfig;
  activity: TScanConfigActivity;
  config: Record<string, Json>;
  /** the campaign the config belongs to: it keeps the form read-only */
  campaignId: string;
  /** the specific single-coordinate config this view shows, if it differs from the campaign itself */
  singleScanId?: string;
  virtualLabId: string;
  projectId: string;
  variant: TViewVariant;
};

const LOADING_CLASS = 'h-96 w-full animate-pulse rounded-2xl bg-white/10';

/**
 * Read-only view of the config a model was made with, drawn with the workflow's own editor: a
 * single-coordinate config is a strict subset of its scan config, so the same schema validates
 * it. A config the current schema rejects (saved with an earlier obi-one version) is shown as
 * JSON instead.
 */
export function WorkflowConfigView(props: Props) {
  const { schema, isLoading } = useObioneJsonSchema({ schemaName: props.scanConfig.schemaName });
  const form = useMemo(
    () => (schema ? toScanConfigForm(props.config, schema) : null),
    [schema, props.config]
  );
  const valid = useMemo(
    () => (schema && form ? createConfigValidator(schema)(form) === null : false),
    [schema, form]
  );

  if (isLoading) return <div className={LOADING_CLASS} />;
  if (!form) {
    return (
      <RawConfig
        config={props.config}
        variant={props.variant}
        note="The workflow form could not be loaded, so the configuration is shown as it was saved."
      />
    );
  }
  if (!valid) {
    return (
      <RawConfig
        config={props.config}
        variant={props.variant}
        note={`This configuration was made with obi-one ${props.config.obi_one_version ?? 'of an earlier version'} and no longer matches the workflow, so it is shown as it was saved.`}
      />
    );
  }
  return <LoadedView {...props} form={form} />;
}

function RawConfig({
  config,
  variant,
  note,
}: {
  config: Json;
  variant: TViewVariant;
  note: string;
}) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm opacity-80">{note}</p>
      <JsonView value={config} variant={variant} />
    </div>
  );
}

function LoadedView({ form, ...props }: Props & { form: Config }) {
  const { isLoading, error, unresolvedMessage, ready } = useScanConfiguration({
    scanConfig: props.scanConfig,
    initialConfig: form,
    virtualLabId: props.virtualLabId,
    projectId: props.projectId,
    origin: props.campaignId,
    readOnly: true,
    activity: props.activity,
    campaignOriginAction: ScanConfigCampaignOriginActionDict.View,
  });

  if (isLoading) return <div className={LOADING_CLASS} />;
  if (error || unresolvedMessage || !ready) {
    return (
      <RawConfig
        config={props.config}
        variant={props.variant}
        note={error?.message ?? unresolvedMessage ?? 'The workflow form could not be loaded.'}
      />
    );
  }

  return (
    // the editor's h-full columns need a real height, and a white backing on a dark page
    <div
      className={cn(
        styles.view,
        'h-[min(800px,80vh)] min-h-0 rounded-2xl bg-white p-3 text-primary-9'
      )}
    >
      <ScanConfigTemplate {...ready} aiEnabled={false} hideTabs singleScanId={props.singleScanId} />
    </div>
  );
}
