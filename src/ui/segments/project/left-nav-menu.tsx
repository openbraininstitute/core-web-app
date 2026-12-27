'use client';

import { useQuery } from '@tanstack/react-query';
import { filter, sumBy } from 'es-toolkit/compat';
import { usePathname } from 'next/navigation';
import { type ComponentProps, Suspense } from 'react';

import { config } from '@/config';
import { DEFAULT_GET_STARTED_VIDEO_SLUG } from '@/features/learn/tutorials/constants';
import { useWorkspaceMembership } from '@/hooks/use-user-membership';
import { getClient } from '@/services/sanity';
import { useDefaultBreakpoint } from '@/ui/hooks/create-break-point';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { Button } from '@/ui/molecules/button';
import { HoverPrefetchLink } from '@/ui/molecules/hover-prefetch-link';
import {
  getQuickAccessQuery,
  type IQuickAccessList,
} from '@/ui/segments/project/get-started/query';
import { keyBuilder as keyBuilderExternal } from '@/ui/use-query-keys/third-parties';
import { cn } from '@/utils/css-class';
import { getActiveSection } from '@/utils/get-section';

import { ProjectCard } from './banner/banner';
import { ProjectCardSkeletonShimmer } from './banner/banner-skeleton';

type Props = {
  className?: ComponentProps<'div'>['className'];
  /** How many tutorials there are, shown beside Tutorials. */
  tutorialCount: number;
};

const links = [
  {
    key: 'get-started',
    title: 'Get started',
    url: '',
    requireRole: false,
  },
  {
    key: 'quick-access',
    title: 'Quick access',
    url: 'quick-access/data',
    requireRole: false,
  },
  {
    key: 'tutorials',
    title: 'Tutorials',
    url: 'tutorials',
    requireRole: false,
  },
  {
    key: 'activities',
    title: 'Activities',
    url: 'activities',
    requireRole: false,
  },
];

export function LeftMenu({ className, tutorialCount }: Props) {
  const breakpoint = useDefaultBreakpoint();
  const { virtualLabId, projectId } = useWorkspace();
  const { isVirtualLabAdmin: isAdmin, isProjectAdmin } = useWorkspaceMembership({
    virtualLabId,
    projectId,
  });
  const pathname = usePathname();
  const client = getClient();

  const hashedLinks = filter(
    links.map((link) => ({
      ...link,
      baseUrl: link.url,
      url: `${config.ROOT_ROUTE}/${virtualLabId}/${projectId}/${link.url}`,
    })),
    (link) => !link.requireRole || (link.requireRole && (isAdmin || isProjectAdmin))
  );

  const { data: qaListCount, isLoading: loadingQuickAccess } = useQuery({
    queryKey: keyBuilderExternal.quickAccessList(),
    queryFn: () => client.fetch<Array<IQuickAccessList>>(getQuickAccessQuery()),
    select: (list) => sumBy(list, (item) => (item.list ?? []).length),
  });

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <Suspense fallback={<ProjectCardSkeletonShimmer />}>
        <ProjectCard />
      </Suspense>
      <div className="flex w-full flex-col items-center justify-center gap-2">
        {hashedLinks.map(({ title, key, url, baseUrl }) => {
          const isActive = getActiveSection(pathname) === baseUrl;

          let count: number | null = null;
          let href = url;
          if (key === 'quick-access') count = loadingQuickAccess ? null : (qaListCount ?? 0);
          if (key === 'tutorials') {
            count = tutorialCount;
            href = `${url}/${DEFAULT_GET_STARTED_VIDEO_SLUG}`;
          }

          return (
            <Button
              key={key}
              rounded
              borderless
              asChild
              variant="outline"
              className="h-auto w-full justify-start font-bold shadow-sm"
              size={breakpoint === 'xl' ? 'lg' : 'md'}
              aria-label={isActive ? 'active' : ''}
              active={isActive}
            >
              <HoverPrefetchLink href={href} data-menu-item={title}>
                {title}
                {count !== null && (
                  <span
                    className={cn('ml-auto font-light', {
                      'text-gray-500': !isActive,
                      'text-white/70': isActive,
                    })}
                  >
                    {count}
                  </span>
                )}
              </HoverPrefetchLink>
            </Button>
          );
        })}
      </div>
    </div>
  );
}

export default LeftMenu;
