'use client';

import { CheckCircleFilled, DownloadOutlined, LoadingOutlined } from '@ant-design/icons';
import { useAtomValue } from 'jotai';
import { AnimatePresence, motion } from 'motion/react';
import { type ReactNode, useCallback, useState } from 'react';

import { useAppNotification } from '@/components/notification';
import { getEntityByExtendedType } from '@/entity-configuration/domain/helpers';
// direct module import: the react barrel would close a module-init cycle via the grid host
import {
  EXPANDING_PILL_BASE_CLASS,
  EXPANDING_PILL_IDLE_CLASS,
  ExpandingPillContent,
} from '@/features/data-grid/react/expanding-toolbar-button';
import { downloadArchive, downloadFailedNotification } from '@/services/entity-download';
import sessionAtom from '@/state/session';
import { Button } from '@/ui/molecules/button';
import {
  SelectionBadgeAnchor,
  SelectionCountBadge,
} from '@/ui/segments/data-table/elements/selection-count-badge';
import { cn } from '@/utils/css-class';

import type { EntityCoreIdentifiable } from '@/api/entitycore/types/shared/global';
import type { WorkspaceContext } from '@/types/common';
import type { RenderButtonProps } from '@/ui/segments/data-table/elements/bulk-action-props';

const DownloadStateDict = {
  idle: 'idle',
  loading: 'loading',
  success: 'success',
  error: 'error',
} as const;

type TDownloadState = (typeof DownloadStateDict)[keyof typeof DownloadStateDict];

export function EntityDownloadButton<T extends EntityCoreIdentifiable>({
  children,
  selectedIds,
  selectedRows,
  dataType,
  clearSelectedRows,
  selectionCount,
  workspace,
  className,
  expanding = false,
  onDownload,
}: RenderButtonProps<T> & {
  children?: ReactNode;
  selectedIds: string[];
  workspace?: WorkspaceContext;
  className?: string;
  /** Render as the grid's expanding pill (icon at rest, label on hover/focus-visible). */
  expanding?: boolean;
  /** replaces the archive download, e.g. with the page's own download panel */
  onDownload?: (rows: T[]) => void;
}) {
  const session = useAtomValue(sessionAtom);
  const [downloadState, setDownloadState] = useState<TDownloadState>(DownloadStateDict.idle);
  const notify = useAppNotification();
  const entityCount = selectedIds.length;
  const badgeCount = selectionCount ?? entityCount;
  const isSingular = entityCount === 1;

  const download = useCallback(async () => {
    setDownloadState(DownloadStateDict.loading);

    const entity = getEntityByExtendedType({ type: dataType });
    if (!entity) {
      setDownloadState(DownloadStateDict.error);
      notify.error({
        message: 'Download failed',
        description: `Cannot find entity configuration for type: ${dataType}`,
      });
      return;
    }

    const entity_type = entity?.type;

    // a multi-selection has no single name to carry, so the archive keeps the type-only name
    const [onlyRow] = selectedIds.length === 1 ? selectedRows : [];
    const rowName = (onlyRow as { name?: unknown } | undefined)?.name;
    const archiveName = typeof rowName === 'string' ? rowName : undefined;

    try {
      await downloadArchive(entity_type, selectedIds, workspace, archiveName);
      setDownloadState(DownloadStateDict.success);
      setTimeout(() => {
        setDownloadState(DownloadStateDict.idle);
        clearSelectedRows?.();
      }, 2000);
    } catch (error) {
      setDownloadState(DownloadStateDict.error);
      notify.error(downloadFailedNotification(error));
      setTimeout(() => setDownloadState(DownloadStateDict.idle), 2000);
    }
  }, [selectedIds, selectedRows, dataType, clearSelectedRows, notify.error, workspace]);

  const getButtonLabel = (): string => {
    return isSingular ? 'Download entity' : 'Download entities';
  };

  const renderButtonIcon = () => {
    return (
      <AnimatePresence mode="wait">
        {downloadState === DownloadStateDict.loading && (
          <motion.span
            key="loading"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ duration: 0.15 }}
          >
            <LoadingOutlined spin className="text-lg" />
          </motion.span>
        )}
        {downloadState === DownloadStateDict.success && (
          <motion.span
            key="success"
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ type: 'spring', stiffness: 500, damping: 25 }}
          >
            <CheckCircleFilled className="text-lg text-emerald-400" />
          </motion.span>
        )}
        {downloadState === DownloadStateDict.idle && (
          <motion.span
            key="idle"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ duration: 0.15 }}
          >
            <DownloadOutlined className="text-lg" />
          </motion.span>
        )}
        {downloadState === DownloadStateDict.error && (
          <motion.span
            key="error"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ duration: 0.15 }}
            className="text-red-400"
          >
            !
          </motion.span>
        )}
      </AnimatePresence>
    );
  };

  if (!session) return null;

  // The badge is a plain `div`, so its own `aria-label` is never announced; the count
  // has to ride on the button's accessible name instead.
  const label = getButtonLabel();
  const accessibleLabel = badgeCount > 0 ? `${label} (${badgeCount} selected)` : label;
  const selectionBadge =
    badgeCount > 0 ? (
      <SelectionCountBadge count={badgeCount} className="text-primary-9" />
    ) : undefined;
  /** gradient + chrome marking this as the primary bulk action */
  const palette = cn(
    'border border-white/20 font-semibold text-white',
    'bg-linear-to-r from-primary-9 via-primary-8 to-primary-9 bg-size-[200%_100%]',
    'disabled:cursor-not-allowed disabled:opacity-70'
  );

  if (expanding) {
    // with nothing picked it stays in place, greyed, rather than appearing on a pick
    const idle = onDownload ? selectedRows.length === 0 : entityCount === 0;
    return (
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -20 }}
        transition={{ type: 'spring', stiffness: 400, damping: 25 }}
      >
        <Button
          rounded
          aria-label={idle ? 'Download (select rows first)' : accessibleLabel}
          title={label}
          variant="default"
          disabled={idle || downloadState === DownloadStateDict.loading}
          className={cn(
            EXPANDING_PILL_BASE_CLASS,
            idle
              ? EXPANDING_PILL_IDLE_CLASS
              : cn(palette, 'focus-visible:ring-2 focus-visible:ring-primary-8/40'),
            className
          )}
          onClick={onDownload ? () => onDownload(selectedRows) : download}
          data-testid="bulk-download-button"
        >
          <ExpandingPillContent icon={renderButtonIcon()} label={label} badge={selectionBadge} />
        </Button>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      transition={{ type: 'spring', stiffness: 400, damping: 25 }}
    >
      <Button
        rounded
        aria-label={accessibleLabel}
        variant="default"
        disabled={downloadState === DownloadStateDict.loading}
        className={cn(
          'relative h-12 min-w-45 border border-white/20 px-6 font-semibold',
          'bg-linear-to-r from-primary-9 via-primary-8 to-primary-9 bg-size-[200%_100%]',
          'transition-all duration-300 ease-out',
          'hover:scale-[1.02] active:scale-[0.98]',
          'disabled:cursor-not-allowed disabled:opacity-70',
          className
        )}
        onClick={onDownload ? () => onDownload(selectedRows) : download}
        data-testid="bulk-download-button"
      >
        <span className="flex items-center justify-center gap-2.5">
          {renderButtonIcon()}
          <span className="whitespace-nowrap">{children ?? getButtonLabel()}</span>
        </span>
        {selectionBadge ? (
          <SelectionBadgeAnchor className="top-0 right-2">{selectionBadge}</SelectionBadgeAnchor>
        ) : null}
        <div
          className={cn(
            'pointer-events-none absolute inset-0',
            'bg-linear-to-b from-white/8 to-transparent'
          )}
        />
      </Button>
    </motion.div>
  );
}
