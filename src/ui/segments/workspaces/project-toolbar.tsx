'use client';

import { RiChat3Line, RiHome5Line } from '@remixicon/react';
import { useQuery } from '@tanstack/react-query';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { getUserGroups } from '@/api/virtual-lab-svc/queries/user';
import { getVirtualLab } from '@/api/virtual-lab-svc/queries/virtual-lab';
import { config } from '@/config';
import { WorkspaceMainPages } from '@/constants';
import { logbookFlag, useFlag } from '@/features/feature-flags';
import { useDefaultBreakpoint } from '@/ui/hooks/create-break-point';
import { useIsProjectAccessGranted } from '@/ui/hooks/use-project-access';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { Button } from '@/ui/molecules/button';
import { LinkPending } from '@/ui/molecules/link-pending';
import {
  AiButton,
  TOOLBAR_CIRCLE,
  TOOLBAR_CIRCLE_IDLE,
  TOOLBAR_CIRCLE_SIZE,
} from '@/ui/segments/ai/button';
import { Wallet } from '@/ui/segments/project/balance';
import { SpaceSwitcher } from '@/ui/segments/workspaces/space-switcher';
import { keyBuilder as userKeyBuilder } from '@/ui/use-query-keys/user';
import { keyBuilder } from '@/ui/use-query-keys/workspace';
import { cn } from '@/utils/css-class';
import { getActiveSection } from '@/utils/get-section';
import { HydrateWrapper } from '@/wrappers/hydrate-wrapper';

import type { ReactNode } from 'react';

const FeedbackModal = dynamic(() => import('@/ui/segments/feedbacks/feedback-modal'), {
  ssr: false,
});

type TSection = {
  key: string;
  id: string;
  title: string;
  path: string;
  section: string;
};

const SECTIONS: TSection[] = [
  {
    key: 'learn',
    id: 'workspace-learn',
    title: 'Learn',
    path: WorkspaceMainPages.Learn,
    section: 'learn',
  },
  {
    key: 'data',
    id: 'workspace-explore-data',
    title: 'Data',
    path: WorkspaceMainPages.Data,
    section: WorkspaceMainPages.Data,
  },
  {
    key: 'workflows',
    id: 'workspace-workflows',
    title: 'Workflows',
    path: WorkspaceMainPages.Workflows,
    section: WorkspaceMainPages.Workflows,
  },
  {
    key: 'notebooks',
    id: 'workspace-notebooks',
    title: 'Notebooks',
    path: `notebooks/browse/${ExtendedEntitiesTypeDict.AnalysisNotebookTemplate}`,
    section: 'notebooks',
  },
  {
    key: 'course',
    id: 'workspace-course',
    title: 'Courses',
    path: 'course',
    section: 'course',
  },
  {
    key: 'reports',
    id: 'workspace-reports',
    title: 'Reports',
    path: WorkspaceMainPages.Reports,
    section: 'reports',
  },
  {
    key: 'logbook',
    id: 'workspace-logbook',
    title: 'Logbook',
    path: WorkspaceMainPages.Logbook,
    section: WorkspaceMainPages.Logbook,
  },
];

const HOME_SECTIONS = [
  '',
  'overview',
  'team',
  'credits',
  'activities',
  'tutorials',
  'quick-access',
];

const TAB =
  'group relative flex h-full shrink-0 items-center px-4 has-[[data-pending]]:animate-pulse text-[14px] font-medium text-neutral-600 transition-colors hover:text-primary-9 select-none outline-none focus-visible:text-primary-9 max-[1100px]:px-2.5 max-md:w-full max-md:justify-center max-md:px-1 max-md:text-[min(15px,3.75vw)]';
const TAB_ON =
  'text-primary-9 font-semibold after:absolute after:inset-x-3 after:-bottom-px after:h-[3px] after:rounded-t-full after:bg-primary-9 max-md:after:inset-x-1 max-md:after:top-0 max-md:after:bottom-auto max-md:after:rounded-t-none max-md:after:rounded-b-full';

function Tab({ on, title, children }: { on: boolean; title: string; children: ReactNode }) {
  return (
    <span className="group relative flex h-full max-md:min-w-0 max-md:flex-auto" title={title}>
      {children}
      {!on && (
        <span className="bg-primary-3 pointer-events-none absolute inset-x-3 -bottom-px h-[3px] scale-x-0 rounded-t-full transition-transform duration-200 group-hover:scale-x-100 max-md:hidden" />
      )}
    </span>
  );
}

/** The project's top toolbar: switcher at the left, sections as tabs in the middle, credits, feedback and the assistant at the right. */
export function ProjectToolbar() {
  const { virtualLabId, projectId } = useWorkspace();
  const pathname = usePathname();
  const active = getActiveSection(pathname) ?? '';
  const isAccessGranted = useIsProjectAccessGranted();
  const prefetch = isAccessGranted ? 'auto' : false;

  const base = `${config.ROOT_ROUTE}/${virtualLabId}/${projectId}`;
  const homeOn = HOME_SECTIONS.includes(active);
  const logbook = useFlag(logbookFlag.key) === true;

  const { data: virtualLab } = useQuery({
    queryKey: keyBuilder.getOneLab({ virtualLabId }),
    queryFn: () => getVirtualLab({ id: virtualLabId }),
    enabled: Boolean(virtualLabId) && isAccessGranted,
  });
  const { data: userGroups } = useQuery({
    queryKey: userKeyBuilder.groups(),
    queryFn: () => getUserGroups(),
    staleTime: 1000 * 60 * 5,
  });
  const isLabAdmin = !!userGroups?.data?.groups.some(
    (group) => group.role === 'admin' && group.virtual_lab_id === virtualLabId
  );
  const isCourseTemplate =
    !!virtualLab?.course && virtualLab.course.template_project_id === projectId;

  const sections = SECTIONS.filter(({ key }) => {
    if (key === 'logbook') return logbook;
    if (key === 'course') return isLabAdmin && isCourseTemplate;
    return true;
  });
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const breakpoint = useDefaultBreakpoint();

  return (
    <header className="flex h-16 w-full items-stretch gap-5 border-b border-[#cfd5df] bg-white px-4 max-md:h-14 max-md:gap-2 max-md:px-3">
      <div className="flex min-w-0 flex-1 basis-0 items-center max-md:h-14">
        <div className="flex min-w-0 flex-1 [&>div]:max-w-full [&>div]:min-w-0">
          <SpaceSwitcher className="w-[26rem] max-w-full min-w-0" plain />
        </div>
      </div>
      <nav
        aria-label="Project"
        className="flex shrink-0 items-stretch justify-center max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-40 max-md:h-[calc(3.5rem+env(safe-area-inset-bottom))] max-md:border-t max-md:border-[#cfd5df] max-md:bg-white max-md:pb-[env(safe-area-inset-bottom)] max-md:shadow-[0_-4px_14px_rgb(20_40_90/0.06)]"
      >
        <HydrateWrapper>
          <Tab on={homeOn} title="Home">
            <Link
              id="workspace-home"
              prefetch={prefetch}
              href={`${base}/`}
              aria-label="Home"
              className={cn(TAB, homeOn && TAB_ON)}
            >
              <LinkPending />
              <RiHome5Line aria-hidden className="size-[22px] md:hidden" />
              <span className="max-md:hidden">Home</span>
            </Link>
          </Tab>
          {sections.map(({ key, id, title, path, section }) => {
            const on = active === section;
            return (
              <Tab key={key} on={on} title={title}>
                <Link
                  id={id}
                  prefetch={prefetch}
                  href={`${base}/${path}`}
                  className={cn(TAB, on && TAB_ON)}
                >
                  <LinkPending />
                  {title}
                </Link>
              </Tab>
            );
          })}
        </HydrateWrapper>
      </nav>

      <div className="flex min-w-0 flex-1 basis-0 items-center justify-end gap-1.5 max-md:h-14 max-md:flex-none">
        <HydrateWrapper>
          <Wallet plain />
          <span className="ml-1.5 flex items-center gap-2">
            <Button
              variant="icon"
              id="workspace-feedbacks"
              data-testid="workspace-feedbacks"
              title="Feedback"
              aria-label="Feedback"
              onClick={() => setIsFeedbackOpen(true)}
              className={cn(
                TOOLBAR_CIRCLE,
                TOOLBAR_CIRCLE_IDLE,
                'group p-0 text-neutral-600',
                breakpoint === 'xl' ? TOOLBAR_CIRCLE_SIZE.xl : TOOLBAR_CIRCLE_SIZE.other
              )}
            >
              <RiChat3Line
                aria-hidden
                className={cn(
                  'group-hover:text-primary-9 transition-colors',
                  breakpoint === 'xl' ? 'size-[22px]' : 'size-5'
                )}
              />
            </Button>
            <AiButton />
          </span>
        </HydrateWrapper>
      </div>
      {isFeedbackOpen && (
        <FeedbackModal open={isFeedbackOpen} onClose={() => setIsFeedbackOpen(false)} />
      )}
    </header>
  );
}
