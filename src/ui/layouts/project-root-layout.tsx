'use client';

import { redirect } from 'next/navigation';
import { useContext, useLayoutEffect, useState } from 'react';

import { aiButtonFlag, useFlag } from '@/features/feature-flags';
import { useSuspenseWorkspaceAccessControl } from '@/hooks/use-user-membership';
import { ProjectAccessContext } from '@/ui/hooks/use-project-access';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { usePanelState } from '@/ui/segments/ai/hooks';
import { projectTour, useNextStepOnboarding } from '@/ui/segments/app-setup/discover-app';
import { cn } from '@/utils/css-class';

import type { ReactNode } from 'react';

type Props = {
  children: ReactNode;
};

export function ProjectAccess({ children }: Props) {
  const { virtualLabId, projectId } = useWorkspace();
  const setAccessGranted = useContext(ProjectAccessContext)?.setAccessGranted;
  useNextStepOnboarding({ condition: true, tour: projectTour });
  const { hasWorkspaceAccess, error } = useSuspenseWorkspaceAccessControl({
    virtualLabId,
    projectId,
  });
  useLayoutEffect(() => setAccessGranted?.(true), [setAccessGranted]);

  if (!error && !hasWorkspaceAccess) {
    redirect('/app/virtual-lab/forbidden');
  }

  return <>{children}</>;
}

export function ProjectRootLayout({ children }: Props) {
  // no rail for the AI assistant while it is closed and the top menu has its button: no column for it
  const aiButton = useFlag(aiButtonFlag.key);
  const { isCollapsed } = usePanelState();
  const noRail = aiButton && isCollapsed;
  const [isAccessGranted, setAccessGranted] = useState(false);

  return (
    <div
      id="project-root-layout"
      className={cn(
        'bg-background grid h-screen w-full',
        noRail ? 'grid-cols-[1fr_0px] gap-x-0' : 'grid-cols-[1fr_minmax(3rem,auto)]',
        "grid-rows-[4rem_1fr] gap-x-2 gap-y-3 overflow-hidden [grid-template-areas:'header_header''main_ai']",
        // The workflow tabs sit closer under the toolbar than other pages' titles.
        'has-[.scan-config-tabs]:grid-rows-[4.25rem_1fr] has-[.scan-config-tabs]:gap-y-0',
        // On a workflow page the boxes keep their own foot inset, and the assistant spans what they
        // span: under the tabs rail (40px), its gap (0.5rem) and the boxes' ring (1px).
        'has-[.scan-config-tabs]:[&>#workspace-body]:pb-0',
        'has-[.scan-config-tabs]:[&>#workspace-ai]:mt-[calc(40px+0.5rem+1px)] has-[.scan-config-tabs]:[&>#workspace-ai]:mb-3'
      )}
    >
      <ProjectAccessContext value={{ isAccessGranted, setAccessGranted }}>
        {children}
      </ProjectAccessContext>
    </div>
  );
}

export default ProjectRootLayout;
