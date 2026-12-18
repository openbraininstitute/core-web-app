'use client';

import { RiHome5Line } from '@remixicon/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { config } from '@/config';
import { WorkspaceMainPages } from '@/constants';
import { aiButtonFlag, setFlag, useFlag } from '@/features/feature-flags';
import { useIsProjectAccessGranted } from '@/ui/hooks/use-project-access';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { LinkPending } from '@/ui/molecules/link-pending';
import { AiButton } from '@/ui/segments/ai/button';
import { Wallet } from '@/ui/segments/project/balance';
import { SpaceSwitcher } from '@/ui/segments/workspaces/space-switcher';
import { cn } from '@/utils/css-class';
import { getActiveSection } from '@/utils/get-section';
import { HydrateWrapper } from '@/wrappers/hydrate-wrapper';

import type { ReactNode } from 'react';

type TSection = {
  key: string;
  title: string;
  path: string;
  section: string;
};

const SECTIONS: TSection[] = [
  { key: 'learn', title: 'Learn', path: WorkspaceMainPages.Learn, section: 'learn' },
  { key: 'data', title: 'Data', path: WorkspaceMainPages.Data, section: WorkspaceMainPages.Data },
  {
    key: 'workflows',
    title: 'Workflows',
    path: WorkspaceMainPages.Workflows,
    section: WorkspaceMainPages.Workflows,
  },
  {
    key: 'notebooks',
    title: 'Notebooks',
    path: `notebooks/browse/${ExtendedEntitiesTypeDict.AnalysisNotebookTemplate}`,
    section: 'notebooks',
  },
  { key: 'reports', title: 'Reports', path: WorkspaceMainPages.Reports, section: 'reports' },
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

/** Invisible until hovered: switches the assistant between its side rail and the toolbar's AI button. */
function AiModeSwitch({ aiButton }: { aiButton: boolean }) {
  return (
    <button
      type="button"
      data-testid="ai-mode-switch"
      title={aiButton ? 'Assistant: side rail' : 'Assistant: AI button'}
      aria-label={
        aiButton ? 'Show the assistant as a side rail' : 'Show the assistant as an AI button'
      }
      onClick={() => setFlag(aiButtonFlag.key, !aiButton)}
      className="hover:bg-primary-2 focus-visible:bg-primary-2 absolute top-0 left-0 z-10 size-3 rounded-br-md opacity-0 hover:opacity-100 focus-visible:opacity-100"
    />
  );
}

/** The project's top toolbar: switcher at the left, sections as tabs in the middle, credits and the assistant at the right. */
export function ProjectToolbar() {
  const { virtualLabId, projectId } = useWorkspace();
  const pathname = usePathname();
  const active = getActiveSection(pathname) ?? '';
  const aiButton = useFlag(aiButtonFlag.key) === true;
  const isAccessGranted = useIsProjectAccessGranted();
  const prefetch = isAccessGranted ? 'auto' : false;

  const base = `${config.ROOT_ROUTE}/${virtualLabId}/${projectId}`;
  const homeOn = HOME_SECTIONS.includes(active);

  return (
    <header className="relative flex h-16 w-full items-stretch gap-5 border-b border-[#cfd5df] bg-white px-4 max-md:h-14 max-md:gap-2 max-md:px-3">
      <AiModeSwitch aiButton={aiButton} />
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
          {SECTIONS.map(({ key, title, path, section }) => {
            const on = active === section;
            return (
              <Tab key={key} on={on} title={title}>
                <Link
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
          <span className="ml-1.5 flex items-center gap-2">{aiButton && <AiButton />}</span>
        </HydrateWrapper>
      </div>
    </header>
  );
}
