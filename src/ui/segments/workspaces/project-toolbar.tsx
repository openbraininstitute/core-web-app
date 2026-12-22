'use client';

import { RiChat3Line, RiFootprintLine, RiHome5Line } from '@remixicon/react';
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
import { useIsProjectAccessGranted } from '@/ui/hooks/use-project-access';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { Button } from '@/ui/molecules/button';
import { LinkPending } from '@/ui/molecules/link-pending';
import { AiButton } from '@/ui/segments/ai/button';
import { Wallet } from '@/ui/segments/project/balance';
import { SpaceSwitcher } from '@/ui/segments/workspaces/space-switcher';
import { ToolbarTooltip } from '@/ui/segments/workspaces/toolbar-tooltip';
import { keyBuilder as userKeyBuilder } from '@/ui/use-query-keys/user';
import { keyBuilder } from '@/ui/use-query-keys/workspace';
import { cn } from '@/utils/css-class';
import { getActiveSection } from '@/utils/get-section';
import { HydrateWrapper } from '@/wrappers/hydrate-wrapper';

import type { ReactNode } from 'react';

const FeedbackModal = dynamic(() => import('@/ui/segments/feedbacks/feedback-modal'), {
  ssr: false,
});

type TToolbarTab = {
  id: string;
  title: string;
  path: string;
  section: string;
};

const COURSE_TAB_ID = 'workspace-course';
const LOGBOOK_TAB_ID = 'workspace-logbook';

const TABS: TToolbarTab[] = [
  {
    id: 'workspace-learn',
    title: 'Learn',
    path: WorkspaceMainPages.Learn,
    section: WorkspaceMainPages.Learn,
  },
  {
    id: 'workspace-explore-data',
    title: 'Data',
    path: WorkspaceMainPages.Data,
    section: WorkspaceMainPages.Data,
  },
  {
    id: 'workspace-workflows',
    title: 'Workflows',
    path: WorkspaceMainPages.Workflows,
    section: WorkspaceMainPages.Workflows,
  },
  {
    id: 'workspace-notebooks',
    title: 'Notebooks',
    path: `notebooks/browse/${ExtendedEntitiesTypeDict.AnalysisNotebookTemplate}`,
    section: 'notebooks',
  },
  { id: COURSE_TAB_ID, title: 'Courses', path: 'course', section: 'course' },
  {
    id: 'workspace-reports',
    title: 'Reports',
    path: WorkspaceMainPages.Reports,
    section: WorkspaceMainPages.Reports,
  },
  {
    id: LOGBOOK_TAB_ID,
    title: 'Logbook',
    path: WorkspaceMainPages.Logbook,
    section: WorkspaceMainPages.Logbook,
  },
];

const HOME_SECTIONS = [
  '',
  'team',
  'credits',
  'activities',
  'tutorials',
  'quick-access',
  'ai-assistants',
];

const TAB =
  'group relative flex h-full shrink-0 items-center px-4 has-[[data-pending]]:animate-pulse text-[14px] font-medium text-neutral-4 transition-colors hover:text-primary-9 select-none outline-none focus-visible:text-primary-9 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-8 max-[1100px]:px-2.5 max-[900px]:px-1.5 max-md:w-full max-md:justify-center max-md:px-1 max-md:text-[min(15px,3.75vw)]';
const TAB_ON =
  'text-primary-9 font-semibold after:absolute after:inset-x-3 after:-bottom-px after:h-[3px] after:rounded-t-full after:bg-primary-9 max-md:after:inset-x-1 max-md:after:top-0 max-md:after:bottom-auto max-md:after:rounded-t-none max-md:after:rounded-b-full';
const ICON_BUTTON =
  'text-neutral-4 hover:text-primary-9 focus-visible:text-primary-9 size-9 shrink-0 rounded-full border border-current bg-white p-0 shadow-none hover:bg-white';

function Tab({ on, children }: { on: boolean; children: ReactNode }) {
  return (
    <span className="group relative flex h-full max-md:min-w-0 max-md:flex-auto">
      {children}
      {!on && (
        <span className="bg-primary-3 pointer-events-none absolute inset-x-3 -bottom-px h-[3px] scale-x-0 rounded-t-full transition-transform duration-200 group-hover:scale-x-100 max-md:hidden" />
      )}
    </span>
  );
}

/** The top toolbar of a project's pages. */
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

  const tabs = TABS.filter(({ id }) => {
    if (id === LOGBOOK_TAB_ID) return logbook;
    if (id === COURSE_TAB_ID) return isLabAdmin && isCourseTemplate;
    return true;
  });
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);

  return (
    <header className="flex h-16 w-full items-stretch gap-5 border-b border-neutral-2 bg-white px-4 max-md:h-14 max-md:gap-2 max-md:px-3">
      <div className="flex min-w-0 flex-1 basis-0 items-center max-md:h-14">
        <SpaceSwitcher className="w-[26rem] max-w-full min-w-0" />
      </div>
      <nav
        aria-label="Project"
        className="flex shrink-0 items-stretch justify-center max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-40 max-md:h-[calc(3.5rem+env(safe-area-inset-bottom))] max-md:border-t max-md:border-neutral-2 max-md:bg-white max-md:pb-[env(safe-area-inset-bottom)] max-md:shadow-[0_-4px_14px] max-md:shadow-primary-9/6"
      >
        <HydrateWrapper>
          <Tab on={homeOn}>
            <Link
              id="workspace-home"
              data-testid="workspace-home"
              prefetch={prefetch}
              href={`${base}/`}
              aria-label="Home"
              aria-current={homeOn ? 'page' : undefined}
              className={cn(TAB, homeOn && TAB_ON)}
            >
              <LinkPending />
              <RiHome5Line aria-hidden className="size-[22px] md:hidden" />
              <span className="max-md:hidden">Home</span>
            </Link>
          </Tab>
          {tabs.map(({ id, title, path, section }) => {
            const on = active === section;
            return (
              <Tab key={id} on={on}>
                <Link
                  id={id}
                  data-testid={id}
                  prefetch={prefetch}
                  href={`${base}/${path}`}
                  aria-current={on ? 'page' : undefined}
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

      <div className="flex min-w-0 flex-1 basis-0 items-center justify-end gap-1.5 max-md:h-14 max-md:flex-none max-md:gap-1">
        <HydrateWrapper>
          <Wallet />
          <ToolbarTooltip label="Walkthroughs">
            <Button
              variant="icon"
              id="workspace-walkthroughs"
              data-testid="workspace-walkthroughs"
              aria-label="Walkthroughs"
              className={ICON_BUTTON}
            >
              <RiFootprintLine aria-hidden className="size-[18px]" />
            </Button>
          </ToolbarTooltip>
          <ToolbarTooltip label="Send Feedback">
            <Button
              variant="icon"
              id="workspace-feedbacks"
              data-testid="workspace-feedbacks"
              aria-label="Send Feedback"
              onClick={() => setIsFeedbackOpen(true)}
              className={ICON_BUTTON}
            >
              <RiChat3Line aria-hidden className="size-[18px]" />
            </Button>
          </ToolbarTooltip>
          <AiButton />
        </HydrateWrapper>
      </div>
      {isFeedbackOpen && (
        <FeedbackModal open={isFeedbackOpen} onClose={() => setIsFeedbackOpen(false)} />
      )}
    </header>
  );
}
