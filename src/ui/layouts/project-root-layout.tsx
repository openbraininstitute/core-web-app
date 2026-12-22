'use client';

import { redirect } from 'next/navigation';
import { useContext, useLayoutEffect, useState } from 'react';

import { useSuspenseWorkspaceAccessControl } from '@/hooks/use-user-membership';
import { ProjectAccessContext } from '@/ui/hooks/use-project-access';
import { useWorkspace } from '@/ui/hooks/use-workspace';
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
  const [isAccessGranted, setAccessGranted] = useState(false);

  return (
    <div
      id="project-root-layout"
      className={cn(
        'bg-background grid h-screen w-full grid-cols-[1fr_auto]',
        "grid-rows-[4rem_1fr] gap-x-2 overflow-clip [grid-template-areas:'header_header''main_ai']",
        // The toolbar's tabs are a bar along the foot of a phone.
        'max-md:pb-[calc(3.5rem+env(safe-area-inset-bottom))]',
        // The workflow tabs sit closer under the toolbar than other pages' titles.
        'has-[.scan-config-tabs]:grid-rows-[4.25rem_1fr]',
        // On a workflow page the boxes keep their own foot inset, and the assistant spans what they
        // span: under the tabs rail (40px), its gap (0.5rem) and the boxes' ring (1px).
        'has-[.scan-config-tabs]:[&>#workspace-body]:py-0',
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
