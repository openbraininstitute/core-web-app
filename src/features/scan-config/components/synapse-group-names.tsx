'use client';

import { ExclamationCircleOutlined } from '@ant-design/icons';
import { isEqual } from 'es-toolkit';
import { type ReactNode, useMemo } from 'react';
import { match } from 'ts-pattern';

import { Notice } from '@/features/scan-config/components/memodel-compatibility/compatibility-notice';
import { isPlainObject } from '@/features/scan-config/components/utils';
import { SYNAPSE_GROUPS_BLOCK, SynapseGroupClashKind } from '@/features/scan-config/constants';
import { findSynapseGroupClashes } from '@/features/scan-config/helpers';
import {
  useInputPopulations,
  useReservedSynapseGroupName,
} from '@/features/scan-config/hooks/use-input-populations';
import { useConfigValue, useReportIssue } from '@/features/scan-config/use-config-store';
import { messages } from '@/i18n/en/synaptome';

import type {
  Config,
  TSupportedEntitiesForScanConfiguration,
  TSynapseGroupClash,
} from '@/features/scan-config/types';
import type { Nullish } from '@/utils/type';

type TEntityProps = { entity: TSupportedEntitiesForScanConfiguration | Nullish };

const NO_GROUPS: readonly string[] = [];

const selectGroupKeys = (config: Config) => {
  const groups = config[SYNAPSE_GROUPS_BLOCK];
  return isPlainObject(groups) ? Object.keys(groups) : NO_GROUPS;
};

function clashMessage({ group, kind }: TSynapseGroupClash) {
  const template = match(kind)
    .with(SynapseGroupClashKind.Existing, () => messages.SynapseGroupPopulationExists)
    .with(SynapseGroupClashKind.Duplicate, () => messages.SynapseGroupPopulationDuplicate)
    .exhaustive();
  return template.replace('$$', group);
}

function useSynapseGroupClashes(entity: TEntityProps['entity']) {
  const populations = useInputPopulations(entity);
  const groupKeys = useConfigValue(selectGroupKeys, isEqual);
  return useMemo(() => findSynapseGroupClashes(groupKeys, populations), [groupKeys, populations]);
}

function IssueReporter({ path, message }: { path: string; message: string }) {
  useReportIssue(path, message);
  return null;
}

/** Blocks Generate while a synapse group would create a population obi-one rejects. */
export function SynapseGroupNamesCheck({ entity }: TEntityProps) {
  const clashes = useSynapseGroupClashes(entity);
  return (
    <>
      {clashes.map((clash) => (
        <IssueReporter
          key={clash.group}
          path={`/${SYNAPSE_GROUPS_BLOCK}/${clash.group}`}
          message={clashMessage(clash)}
        />
      ))}
    </>
  );
}

/** Hands the synapse-group form the names a new group must skip. */
export function WithReservedSynapseGroupNames({
  entity,
  children,
}: TEntityProps & { children: (isTaken: ((name: string) => boolean) | undefined) => ReactNode }) {
  const isTaken = useReservedSynapseGroupName(entity);
  return <>{children(isTaken)}</>;
}

export function SynapseGroupNamesResult({ entity }: TEntityProps) {
  const clashes = useSynapseGroupClashes(entity);
  if (clashes.length === 0) return null;

  return (
    <div className="flex flex-col gap-3 pt-6 pb-4">
      {clashes.map((clash) => (
        <Notice
          key={clash.group}
          className="text-destructive"
          icon={<ExclamationCircleOutlined />}
          message={clashMessage(clash)}
        />
      ))}
    </div>
  );
}
