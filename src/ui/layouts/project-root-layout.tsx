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
        "grid-rows-[4rem_1fr] overflow-clip [grid-template-areas:'header_header''main_ai']",
        '[--page-gutter:--spacing(2)]',
        'has-[#workspace-ai[data-state=open]]:gap-x-2 has-[#workspace-ai[data-state=open]]:[--page-gutter:0px]',
        // The toolbar's tabs are a bar along the foot of a phone.
        'max-md:pb-[calc(3.5rem+env(safe-area-inset-bottom))]',
        // The workflow tabs sit closer under the toolbar than other pages' titles.
        'scan-config-page:grid-rows-[4.25rem_1fr]',
        // On a workflow page the boxes keep their own foot inset, and the assistant spans what they
        // span: under the tabs rail (40px), its gap (0.5rem) and the boxes' ring (1px).
        'scan-config-page:[&>#workspace-body]:py-0',
        'scan-config-page:[&>#workspace-ai]:mt-[calc(40px+0.5rem+1px)]'
      )}
    >
      <ProjectAccessContext value={{ isAccessGranted, setAccessGranted }}>
        {children}
      </ProjectAccessContext>
    </div>
  );
}

export default ProjectRootLayout;
