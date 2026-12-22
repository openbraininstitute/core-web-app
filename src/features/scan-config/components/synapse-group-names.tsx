'use client';

import { ExclamationCircleOutlined, LoadingOutlined, WarningOutlined } from '@ant-design/icons';
import { isEqual } from 'es-toolkit';
import { type ReactNode, useMemo } from 'react';
import { match } from 'ts-pattern';

import { Notice } from '@/features/scan-config/components/memodel-compatibility/compatibility-notice';
import {
  InputPopulationsStatus,
  SYNAPSE_GROUPS_BLOCK,
  SynapseGroupClashKind,
} from '@/features/scan-config/constants';
import { findSynapseGroupClashes, synapseGroupKeys } from '@/features/scan-config/helpers';
import {
  useInputPopulations,
  useReservedSynapseGroupName,
} from '@/features/scan-config/hooks/use-input-populations';
import {
  IssueReporter,
  useConfigValue,
  useReportIssue,
} from '@/features/scan-config/use-config-store';
import { messages } from '@/i18n/en/synaptome';
import { Button } from '@/ui/molecules/button';

import type {
  TInputPopulationsState,
  TInputPopulationsStatus,
  TIsEntryNameTaken,
  TSupportedEntitiesForScanConfiguration,
  TSynapseGroupClash,
} from '@/features/scan-config/types';
import type { Nullish } from '@/utils/type';

type TEntityProps = { entity: TSupportedEntitiesForScanConfiguration | Nullish };

const BLOCKING_MESSAGE: Record<TInputPopulationsStatus, string | undefined> = {
  [InputPopulationsStatus.Ready]: undefined,
  [InputPopulationsStatus.Loading]: messages.SynapseGroupNamesChecking,
  [InputPopulationsStatus.Failed]: messages.SynapseGroupNamesCheckFailed,
};

function clashMessage({ group, kind }: TSynapseGroupClash) {
  const template = match(kind)
    .with(SynapseGroupClashKind.Existing, () => messages.SynapseGroupPopulationExists)
    .with(SynapseGroupClashKind.Duplicate, () => messages.SynapseGroupPopulationDuplicate)
    .exhaustive();
  return template.replace('$$', group);
}

function useSynapseGroupNames(entity: TEntityProps['entity']) {
  const { status, populations, retry } = useInputPopulations(entity);
  const groupKeys = useConfigValue(synapseGroupKeys, isEqual);
  const clashes = useMemo(
    () => findSynapseGroupClashes(groupKeys, populations),
    [groupKeys, populations]
  );
  return { status, retry, clashes };
}

/** Blocks Generate until every synapse group is known to create populations obi-one accepts. */
export function SynapseGroupNamesCheck({ entity }: TEntityProps) {
  const { status, clashes } = useSynapseGroupNames(entity);
  useReportIssue(`/${SYNAPSE_GROUPS_BLOCK}`, BLOCKING_MESSAGE[status]);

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
}: TEntityProps & { children: (isTaken: TIsEntryNameTaken) => ReactNode }) {
  const isTaken = useReservedSynapseGroupName(entity);
  return <>{children(isTaken)}</>;
}

function NamesStatusNotice({ status, retry }: Pick<TInputPopulationsState, 'status' | 'retry'>) {
  return match(status)
    .with(InputPopulationsStatus.Ready, () => null)
    .with(InputPopulationsStatus.Loading, () => (
      <Notice
        className="text-primary-9"
        icon={<LoadingOutlined />}
        message={messages.SynapseGroupNamesChecking}
      />
    ))
    .with(InputPopulationsStatus.Failed, () => (
      <Notice
        className="text-warning"
        icon={<WarningOutlined />}
        message={messages.SynapseGroupNamesCheckFailed}
        action={
          retry && (
            <Button
              type="button"
              rounded
              variant="outline"
              size="sm"
              onClick={retry}
              className="self-start"
            >
              {messages.SynapseGroupNamesRetry}
            </Button>
          )
        }
      />
    ))
    .exhaustive();
}

export function SynapseGroupNamesResult({ entity }: TEntityProps) {
  const { status, retry, clashes } = useSynapseGroupNames(entity);
  if (status === InputPopulationsStatus.Ready && clashes.length === 0) return null;

  return (
    <div className="flex flex-col gap-3 pt-6 pb-4">
      <NamesStatusNotice status={status} retry={retry} />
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
