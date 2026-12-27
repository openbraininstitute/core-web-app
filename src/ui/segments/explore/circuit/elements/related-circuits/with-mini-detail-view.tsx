'use client';

import { useEffect } from 'react';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import {
  makeSelectEntityClickEvent,
  useMiniDetailView,
  useSelectEntityClickEvent,
} from '@/ui/segments/mini-detail-view/event';
import { MiniDetailView } from '@/ui/segments/mini-detail-view/mini-detail-view';
import { cn } from '@/utils/css-class';
import { isProjectPrivateRecord } from '@/utils/workspace-scope';

import type { ReactNode } from 'react';
import type { ICircuit } from '@/api/entitycore/types/entities/circuit';

/** One related-circuits tab with the mini detail view its rows open; closes it when the tab goes. */
export function WithMiniDetailView({ children }: { children: ReactNode }) {
  const { projectId } = useWorkspace();
  const { mdv, setMdv } = useMiniDetailView();

  useSelectEntityClickEvent<ICircuit>((event) => {
    setMdv(event.detail.display);
  });

  useEffect(() => {
    setMdv(false);
    return () => {
      makeSelectEntityClickEvent({ display: false, data: null });
      setMdv(false);
    };
  }, [setMdv]);

  return (
    <div
      data-testid="related-circuits-listing"
      className={cn('grid gap-2', {
        "grid-cols-[minmax(0,1fr)_minmax(30rem,44rem)] [grid-template-areas:'body_mini-view']": mdv,
        "grid-cols-1 [grid-template-areas:'body']": !mdv,
      })}
    >
      <div className="min-w-0 [grid-area:body]">{children}</div>
      <div className={cn('[grid-area:mini-view]', { hidden: !mdv })}>
        <MiniDetailView
          dataType={ExtendedEntitiesTypeDict.Circuit}
          isPrivate={(record) => isProjectPrivateRecord(record, projectId)}
        />
      </div>
    </div>
  );
}
