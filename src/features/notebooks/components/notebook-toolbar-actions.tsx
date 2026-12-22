'use client';

import { DownOutlined, LoadingOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { Dropdown } from 'antd';
import Image from 'next/image';
import { useState } from 'react';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { getVirtualLab } from '@/api/virtual-lab-svc/queries/virtual-lab';
import { SessionSizePanel } from '@/features/notebooks/components/session-size-panel';
import { useJupyterHubContext } from '@/features/notebooks/hooks/use-jupyter-hub-context';
import { useNotebookProfiles } from '@/features/notebooks/hooks/use-run-notebook';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { UploadDataButton } from '@/ui/segments/explore/upload-data-button';
import { keyBuilder } from '@/ui/use-query-keys/workspace';

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';

/** Upload and Open JupyterHub, at the left of the notebooks table's toolbar. */
export function NotebookToolbarActions({ dataType }: { dataType: TExtendedEntitiesTypeDict }) {
  const { virtualLabId, projectId } = useWorkspace();
  const [sizeMenuOpen, setSizeMenuOpen] = useState(false);

  const { data: virtualLabData } = useQuery({
    queryKey: keyBuilder.getOneLab({ virtualLabId }),
    queryFn: () => getVirtualLab({ id: virtualLabId }),
    enabled: Boolean(virtualLabId),
  });

  const { profiles, defaultProfile } = useNotebookProfiles();
  const hub = useJupyterHubContext();
  if (!hub) return null;
  const { panel: sessionPanel, openJupyterHub, pendingLaunch, launchBusy } = hub;
  const loading = pendingLaunch !== undefined;

  const course = virtualLabData?.course;
  const isCourseStudentProject = !!course && course.template_project_id !== projectId;

  return (
    <div className="flex items-center gap-2">
      {dataType === ExtendedEntitiesTypeDict.AnalysisNotebookTemplate &&
        (!course || course.template_project_id === projectId) && (
          <UploadDataButton
            compact
            entityType={ExtendedEntitiesTypeDict.AnalysisNotebookTemplate}
            label="Upload"
          />
        )}
      <Dropdown
        trigger={['click']}
        placement="bottomLeft"
        open={sizeMenuOpen && !launchBusy && !isCourseStudentProject}
        onOpenChange={setSizeMenuOpen}
        disabled={launchBusy || isCourseStudentProject}
        destroyOnHidden
        popupRender={() => (
          <SessionSizePanel
            profiles={profiles}
            defaultProfile={defaultProfile}
            sessionPanel={sessionPanel}
            onClose={() => setSizeMenuOpen(false)}
            onSelect={(profile) => openJupyterHub({ profile })}
          />
        )}
      >
        <button
          disabled={launchBusy}
          type="button"
          className="flex h-10 min-w-0 items-center gap-2 rounded-full border border-[#F37726] bg-white px-4 text-[13px] font-semibold text-[#F37726] transition-colors enabled:hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-50"
          data-testid="open-jupyterhub-button"
          onClick={
            isCourseStudentProject ? () => openJupyterHub({ reuseExisting: true }) : undefined
          }
        >
          <div className="truncate">Open JupyterHub</div>
          <span className="flex shrink-0 items-center gap-2">
            {loading ? (
              <LoadingOutlined className="size-5 text-[#F37726]" />
            ) : (
              <Image src="/images/jupyter.svg" alt="Jupyter hub" width={20} height={20} />
            )}
            {!isCourseStudentProject && <DownOutlined className="text-xs" />}
          </span>
        </button>
      </Dropdown>
    </div>
  );
}
