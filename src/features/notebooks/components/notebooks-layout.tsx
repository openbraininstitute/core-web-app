'use client';

import { useQuery } from '@tanstack/react-query';
import { domAnimation, LazyMotion, m } from 'motion/react';
import { type ReactNode, useCallback, useRef, useState } from 'react';

import { isNotebook } from '@/api/entitycore/types';
import { getVirtualLab } from '@/api/virtual-lab-svc/queries/virtual-lab';
import { NotebookLeftMenu } from '@/features/notebooks/components/notebook-left-menu';
import { SyncNotebookModal } from '@/features/notebooks/components/update-notebook-modal';
import { JupyterHubContext } from '@/features/notebooks/hooks/use-jupyter-hub-context';
import { useJupyterHubSessions } from '@/features/notebooks/hooks/use-run-notebook';
import { BOX_CLASS } from '@/features/scan-config/components/shared/box-class';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { useContributionEntityClickEvent } from '@/ui/segments/contribute/event';
import { ContributionModal } from '@/ui/segments/contribute/modal';
import { useMiniDetailView, useSelectEntityClickEvent } from '@/ui/segments/mini-detail-view/event';
import { keyBuilder } from '@/ui/use-query-keys/workspace';
import { cn } from '@/utils/css-class';

import type { EntityCoreObjectTypes } from '@/api/entitycore/types';

type Props = {
  children: ReactNode;
};

const RAIL_WIDTH = 364;

export function NotebooksLayout({ children }: Props) {
  const { virtualLabId, projectId } = useWorkspace();
  const [isGridAnimating, setIsGridAnimating] = useState(false);
  const { mdv, setMdv } = useMiniDetailView();

  useSelectEntityClickEvent((ev) => {
    setMdv(ev.detail.display);
  });

  const { data: virtualLabData } = useQuery({
    queryKey: keyBuilder.getOneLab({ virtualLabId }),
    queryFn: () => getVirtualLab({ id: virtualLabId }),
    enabled: Boolean(virtualLabId),
  });

  const hub = useJupyterHubSessions({ cloud: virtualLabData?.compute_cell });

  const course = virtualLabData?.course;
  const [syncRecord, setSyncRecord] = useState<EntityCoreObjectTypes | null>(null);
  const pendingSyncRef = useRef<EntityCoreObjectTypes | null>(null);

  useContributionEntityClickEvent(({ detail }) => {
    if (!detail.display && pendingSyncRef.current) {
      setSyncRecord(pendingSyncRef.current);
      pendingSyncRef.current = null;
    }
  });

  const onNotebookCreateSuccess = useCallback(
    async (notebook: EntityCoreObjectTypes) => {
      if (!isNotebook(notebook) || course?.template_project_id !== projectId) return;
      pendingSyncRef.current = notebook;
    },
    [projectId, course]
  );

  return (
    <JupyterHubContext value={hub}>
      <LazyMotion features={domAnimation}>
        <div
          id="notebooks-layout"
          data-testid="notebooks-layout"
          className="bg-background no-scrollbar h-full w-full overflow-x-hidden overflow-y-auto pr-1 md:overflow-visible"
        >
          <m.div
            id="notebooks-inner-layout"
            className="flex min-h-full flex-col gap-3 px-2 pt-2 pb-4 md:mx-2 md:ml-3 md:grid md:h-full md:max-h-[calc(100vh-6rem)] md:min-h-0 md:w-[calc(100%-10px)] md:grid-rows-[minmax(0,1fr)] md:gap-4 md:overflow-x-clip md:px-2 md:py-0"
            initial={{
              gridTemplateColumns: `${RAIL_WIDTH}px 1fr`,
              gridTemplateAreas: "'aside body'",
            }}
            animate={{
              gridTemplateColumns: mdv ? '3fr 2fr' : `${RAIL_WIDTH}px 1fr`,
              gridTemplateAreas: mdv ? "'body mini-view'" : "'aside body'",
            }}
            transition={{ type: 'spring', stiffness: 320, damping: 30, mass: 0.6 }}
            style={
              isGridAnimating
                ? { willChange: 'grid-template-columns, grid-template-areas' }
                : undefined
            }
            onAnimationStart={() => setIsGridAnimating(true)}
            onAnimationComplete={() => setIsGridAnimating(false)}
          >
            <aside
              className={cn(
                BOX_CLASS,
                'flex min-h-0 shrink-0 flex-col overflow-y-auto p-3 md:h-full md:[grid-area:aside]',
                { hidden: mdv }
              )}
            >
              <NotebookLeftMenu />
            </aside>
            <div
              className={cn(
                'flex h-[70vh] min-h-0 flex-col md:contents',
                mdv &&
                  'max-md:h-auto max-md:gap-3 max-md:*:h-[70vh] max-md:*:max-h-none max-md:*:shrink-0'
              )}
            >
              {children}
            </div>
          </m.div>
        </div>

        <ContributionModal onCreateSuccess={onNotebookCreateSuccess} />
        {syncRecord && course && (
          <SyncNotebookModal
            open
            onClose={() => setSyncRecord(null)}
            record={syncRecord}
            virtualLabId={virtualLabId}
            projectId={projectId}
            courseId={course.id}
          />
        )}
        {hub.creditsModal}
      </LazyMotion>
    </JupyterHubContext>
  );
}
