import { LoadingOutlined } from '@ant-design/icons';
import { RiArrowRightUpLine, RiCheckFill, RiFileCopyLine } from '@remixicon/react';
import { useMutation } from '@tanstack/react-query';
import { includes } from 'es-toolkit/compat';
import { useAtom } from 'jotai';
import { motion } from 'motion/react';
import Link from 'next/link';

import { CircuitScaleDictionary } from '@/api/entitycore/types/entities/circuit';
import { EntityTypeDict } from '@/api/entitycore/types/entity-type';
import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { DownloadIcon } from '@/components/icons/buttons';
import { useAppNotification } from '@/components/notification';
import { config } from '@/config';
import { type TViewVariant, ViewVariant } from '@/constants';
import { getEntityByExtendedType } from '@/entity-configuration/domain/helpers';
import { useCopyToClipboard } from '@/hooks/useCopyClipboard';
import { downloadArchive, downloadFailedNotification } from '@/services/entity-download';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { Button } from '@/ui/molecules/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/molecules/tooltip';
import { downloadPanelCircuitAtom } from '@/ui/segments/explore/circuit/elements/download-panel';
import { cn } from '@/utils/css-class';
import { resolveConcreteEntityPathParam } from '@/utils/url-builder';

import type { EntityCoreObjectTypes } from '@/api/entitycore/types';
import type { ICircuit } from '@/api/entitycore/types/entities/circuit';
import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';

const ROUND_CLASS =
  'hover:bg-primary-7/40 h-12 border border-white/16 shadow-[8px_8px_20px_0px_#0000005C,-12px_-8px_32px_0px_#FFFFFF1F]';

function actionsLook(compact: boolean, theme: TViewVariant | undefined) {
  if (compact)
    return {
      row: 'flex items-center justify-center gap-1',
      variant: 'icon',
      size: 'sm',
      round: 'text-primary-9 hover:bg-neutral-1',
      details: 'text-primary-9 hover:bg-neutral-1',
      detailsContent: <RiArrowRightUpLine />,
    } as const;
  const light = { 'hover:bg-white! hover:text-primary-8!': theme === ViewVariant.Light };
  return {
    row: 'sticky bottom-0 mt-auto flex items-center justify-center gap-2 self-end p-4',
    variant: 'default',
    size: 'default',
    round: cn(ROUND_CLASS, 'w-12', light),
    details: cn(ROUND_CLASS, 'px-10 font-bold', light),
    detailsContent: 'View details',
  } as const;
}

export function DataActions<T extends EntityCoreObjectTypes>({
  record,
  dataType,
  theme,
  openDetailsInNewTab,
  compact = false,
}: {
  record: T;
  dataType?: TExtendedEntitiesTypeDict;
  theme?: TViewVariant;
  openDetailsInNewTab?: boolean;
  /** Small icons in a row of their own, for a pane's header. */
  compact?: boolean;
}) {
  const { virtualLabId, projectId } = useWorkspace();
  const notify = useAppNotification();
  const [, copy, , copying] = useCopyToClipboard();
  const onCopyClipboard = () => copy(record.id);

  const effectiveDataType =
    record.type === EntityTypeDict.Circuit &&
    (record as ICircuit).scale === CircuitScaleDictionary.Single
      ? ExtendedEntitiesTypeDict.SingleNeuronCircuit
      : (dataType ?? record.type);

  // some entities (e.g. extracellular recording arrays) have no full detail page yet — their domain
  // config declares no `detailViewSections`; hide the "View details" action for those so the mini
  // panel is the only view
  const hasDetailView =
    (getEntityByExtendedType({ type: effectiveDataType })?.detailViewSections?.length ?? 0) > 0;

  // a single entity, so the archive is named after it
  const recordName = (record as { name?: unknown }).name;

  const { isPending: pendingDownload, mutateAsync: downloadAsync } = useMutation({
    mutationFn: () =>
      downloadArchive(
        record.type,
        [record.id],
        { virtualLabId, projectId },
        typeof recordName === 'string' ? recordName : undefined
      ),
    onError: (error: Error) => notify.error(downloadFailedNotification(error)),
  });
  const [, setDownloadPanelCircuit] = useAtom(downloadPanelCircuitAtom);
  const onDownload = () => {
    if (
      includes(
        [ExtendedEntitiesTypeDict.Circuit, ExtendedEntitiesTypeDict.SingleNeuronCircuit],
        dataType
      )
    ) {
      setDownloadPanelCircuit(record as ICircuit);
    } else {
      downloadAsync();
    }
  };

  const look = actionsLook(compact, theme);

  return (
    <div className={look.row}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            rounded
            variant={look.variant}
            size={look.size}
            title="Copy ID"
            className={look.round}
            onClick={onCopyClipboard}
          >
            {copying ? (
              <motion.div
                key="checkmark"
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{
                  type: 'spring',
                  stiffness: 500,
                  damping: 30,
                  duration: 0.2,
                }}
              >
                <RiCheckFill
                  className={cn('text-accent-light size-6', {
                    'group:hover:text-primary-8!': theme === ViewVariant.Light,
                  })}
                />
              </motion.div>
            ) : (
              <div key="copy">
                <RiFileCopyLine
                  className={cn({
                    'group:hover:text-primary-8!': theme === ViewVariant.Light,
                  })}
                />
              </div>
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent
          avoidCollisions
          side="top"
          sideOffset={3}
          align="center"
          className={cn('text-primary-8 bg-white', {
            'bg-white text-primary-9': theme === ViewVariant.Light,
          })}
          arrowClassName="bg-white"
        >
          <span>Copy ID</span>
        </TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            rounded
            variant={look.variant}
            size={look.size}
            data-testid="mini-detail-download"
            title="download"
            className={cn('group', look.round)}
            onClick={onDownload}
          >
            {pendingDownload ? (
              <LoadingOutlined spin className="text-primary-3" />
            ) : (
              <DownloadIcon
                className={cn({
                  'group:hover:text-primary-8!': theme === ViewVariant.Light,
                })}
              />
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent
          avoidCollisions
          side="top"
          sideOffset={3}
          align="center"
          className={cn('text-primary-8 bg-white')}
          arrowClassName="bg-white"
        >
          <span>Download</span>
        </TooltipContent>
      </Tooltip>

      {hasDetailView && (
        <Button
          rounded
          asChild
          data-testid="mini-detail-view-details"
          title="Go to details page"
          variant={look.variant}
          size={look.size}
          className={look.details}
        >
          <Link
            href={{
              pathname: `${config.ROOT_ROUTE}/${virtualLabId}/${projectId}/data/view/${resolveConcreteEntityPathParam(effectiveDataType)}/${record.id}`,
            }}
            target={openDetailsInNewTab ? '_blank' : undefined}
            aria-label="View details"
          >
            {look.detailsContent}
          </Link>
        </Button>
      )}
    </div>
  );
}
