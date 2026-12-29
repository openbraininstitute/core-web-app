/**
 * @file The panel that opens beside a list when you click a row.
 *
 * Nobody needs it before the first click. So the list loads first, and the content of this panel
 * loads when the browser is free, or right away if you click a row before that.
 *
 * @example
 * <MiniDetailView dataType={ExtendedEntitiesTypeDict.CellMorphology} />
 */

'use client';

import { useEffect, useState } from 'react';

import { WorkspaceSection } from '@/constants';
import {
  makeSelectEntityClickEvent,
  useMiniDetailView,
  useSelectEntityClickEvent,
} from '@/ui/segments/mini-detail-view/event';
import { preloadable } from '@/utils/preloadable';
import { whenIdle } from '@/utils/when-idle';

import type { EntityCoreObjectTypes } from '@/api/entitycore/types';
import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { TVirtualLab } from '@/api/virtual-lab-svc/queries/types';
import type { TWorkspaceSection } from '@/constants';

const IDLE_LIMIT_MS = 3000;

const { Component: MiniDetailViewRenderer, preload } = preloadable(() =>
  import('@/ui/segments/mini-detail-view').then((module) => module.MiniDetailViewRenderer)
);

type TMiniDetailViewProps = {
  section?: TWorkspaceSection;
  dataType: TExtendedEntitiesTypeDict;
  hideUseModelAction?: boolean;
  /** open "View details" in a new tab, e.g. from a config editor that navigating away would lose */
  openDetailsInNewTab?: boolean;
  workflowTargetType?: TExtendedEntitiesTypeDict;
  /** Pass a predicate where the listing can mix public and owned records. */
  isPrivate?: boolean | ((record: EntityCoreObjectTypes) => boolean);
  virtualLabData?: TVirtualLab;
};

/** The panel beside a listing. Its content loads once the page is idle, or with the first row picked. */
export function MiniDetailView<T extends EntityCoreObjectTypes>({
  section = WorkspaceSection.Data,
  dataType,
  hideUseModelAction,
  openDetailsInNewTab,
  workflowTargetType,
  isPrivate = true,
  virtualLabData,
}: TMiniDetailViewProps) {
  const [record, setRecord] = useState<T | null>(null);
  const { mdv, setMdv } = useMiniDetailView();

  useSelectEntityClickEvent<T>((event) => {
    setRecord(event.detail.data);
  });

  useEffect(() => {
    if (!mdv && record) {
      setRecord(null);
    }
  }, [mdv, record]);

  const onClose = () => {
    setMdv(false);
    setRecord(null);
    makeSelectEntityClickEvent({ data: null, display: false });
  };

  useEffect(() => {
    return () => {
      setMdv(false);
    };
  }, [setMdv]);

  useEffect(() => whenIdle(preload, IDLE_LIMIT_MS), []);

  if (!record) return null;
  return (
    <MiniDetailViewRenderer
      section={section}
      record={record}
      dataType={dataType}
      onClose={onClose}
      dismissOnOutsideInteraction
      hideUseModelAction={hideUseModelAction}
      openDetailsInNewTab={openDetailsInNewTab}
      workflowTargetType={workflowTargetType}
      isPrivate={typeof isPrivate === 'function' ? isPrivate(record) : isPrivate}
      virtualLabData={virtualLabData}
    />
  );
}
