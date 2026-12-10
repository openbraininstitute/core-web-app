'use client';

import { LoadingOutlined, PlusOutlined } from '@ant-design/icons';
import {
  RiArrowDownSLine,
  RiArrowRightSLine,
  RiHome8Line,
  RiSettings3Line,
} from '@remixicon/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { activateEnrolment } from '@/api/workspace-manager/queries/course';
import { getVirtualLabProjects } from '@/api/workspace-manager/queries/virtual-lab';
import { ProjectOrder, Role, SortDirection } from '@/api/workspace-manager/types/schema';
import { Button } from '@/ui/molecules/button';
import { Skeleton } from '@/ui/molecules/skeleton';
import {
  makeTriggerWorkspaceConfigurationClickEvent,
  type TTriggerWorkspaceConfigurationClickEvent,
  useWorkspaceConfigurationClickEvent,
  WorkspaceActions,
} from '@/ui/segments/workspaces/space-manager/event';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';
import { cn } from '@/utils/css-class';

import type { TProject, TVirtualLabWithCourse } from '@/api/workspace-manager/types/schema';

const PAGE_SIZE = 100;

/** Every project of a lab the caller can see, page by page. */
export async function getAllLabProjects(
  params: Omit<Parameters<typeof getVirtualLabProjects>[0], 'offset' | 'limit'>
) {
  const items: TProject[] = [];
  let hasNextPage = true;
  while (hasNextPage) {
    const page = await getVirtualLabProjects({ ...params, offset: items.length, limit: PAGE_SIZE });
    items.push(...page.items);
    hasNextPage = page.pageInfo.hasNextPage && page.items.length > 0;
  }
  return items;
}

type Props = {
  lab: TVirtualLabWithCourse;
  isUserLab: boolean;
  isActive: boolean;
  isOpen: boolean;
  activeProjectId: string | null;
  expandedLabs: Set<string>;
  tryingToExpand: Set<string>;
  toggleLabExpansion: (id: string, action?: 'trying' | 'opened') => void;
};

export function Item({
  lab,
  isUserLab,
  activeProjectId,
  isActive,
  isOpen,
  expandedLabs,
  tryingToExpand,
  toggleLabExpansion,
}: Props) {
  const canCreateProject = lab.viewerRole === Role.Admin;

  const isCourseAdmin = !!lab.course && canCreateProject;
  const templateProjectId = lab.course?.templateProjectUuid ?? null;
  const projectListSort = useMemo(
    () =>
      isCourseAdmin
        ? { orderBy: ProjectOrder.Name, direction: SortDirection.Asc }
        : { orderBy: ProjectOrder.UpdatedAt, direction: SortDirection.Desc },
    [isCourseAdmin]
  );

  const {
    isLoading: projectsLoading,
    data: projects,
    isFetched,
    isSuccess,
  } = useQuery({
    queryKey: workspaceManagerKeys.labProjects(lab.uuid, projectListSort),
    queryFn: () => getAllLabProjects({ virtualLabId: lab.uuid, ...projectListSort }),
    enabled: !!lab.uuid && (isOpen || tryingToExpand.has(lab.uuid)),
  });

  useEffect(() => {
    if (tryingToExpand.has(lab.uuid) && isSuccess && isFetched) {
      toggleLabExpansion(lab.uuid, 'opened');
    }
  }, [tryingToExpand, lab.uuid, isSuccess, isFetched, toggleLabExpansion]);

  const toggle = () => {
    if (expandedLabs.has(lab.uuid) || tryingToExpand.has(lab.uuid)) {
      toggleLabExpansion(lab.uuid);
    } else {
      toggleLabExpansion(lab.uuid, 'trying');
    }
  };

  const onToggleClick = (e: React.MouseEvent<HTMLElement> | React.KeyboardEvent<HTMLElement>) => {
    e.stopPropagation();
    toggle();
  };

  const onProjectClick = ({
    virtualLabId,
    project,
  }: {
    virtualLabId: string;
    project: TProject;
  }) => {
    makeTriggerWorkspaceConfigurationClickEvent({
      on: true,
      type: WorkspaceActions.ProjectPreview,
      data: {
        virtualLabId,
        projectId: project.uuid,
        data: { id: project.uuid, virtual_lab_id: virtualLabId },
      },
    });
  };

  const onCreateProject = (e: React.MouseEvent<HTMLButtonElement, MouseEvent>) => {
    e.stopPropagation();
    makeTriggerWorkspaceConfigurationClickEvent({
      on: true,
      type: WorkspaceActions.NewProject,
      data: { mode: 'fixed-virtual-lab', virtualLabId: lab.uuid },
    });
  };

  const onVlabClick = (
    e: React.MouseEvent<HTMLElement, MouseEvent> | React.KeyboardEvent<HTMLElement>
  ) => {
    e.stopPropagation();
    makeTriggerWorkspaceConfigurationClickEvent({
      on: true,
      type: WorkspaceActions.VirtualLabConfiguration,
      data: {
        virtualLabId: lab.uuid,
        data: { id: lab.uuid },
      },
    });
  };

  const queryClient = useQueryClient();
  const [activationError, setActivationError] = useState<Error | null>(null);
  if (activationError) throw activationError;
  const courseStartDate = lab.course?.startDate ? new Date(lab.course.startDate) : null;
  const courseNotStarted = courseStartDate !== null && courseStartDate > new Date();

  const activation = useMutation({
    mutationFn: ({ courseId }: { courseId: string; projectId: string }) =>
      activateEnrolment({ courseId }),
    onSuccess: (_, { projectId }) => {
      queryClient.invalidateQueries({ queryKey: workspaceManagerKeys.memberships() });
      queryClient.invalidateQueries({ queryKey: workspaceManagerKeys.labProjects(lab.uuid) });
      queryClient.invalidateQueries({
        queryKey: workspaceManagerKeys.project({ virtualLabId: lab.uuid, projectId }),
      });
    },
    onError: (err) =>
      setActivationError(err instanceof Error ? err : new Error('An error occurred')),
  });

  const activateWaitlistedProject = (projectId: string, onSuccess: () => void) => {
    const courseId = lab.course?.uuid;
    if (!courseId || activation.isPending) return;
    activation.mutate({ courseId, projectId }, { onSuccess });
  };

  // On a course, admins get a class roster: template project first, then every
  // student project by name.
  const projectRows = useMemo(() => {
    const rows = [...(projects ?? [])];
    if (isCourseAdmin) {
      return rows.sort((a, b) => {
        if (a.uuid === templateProjectId) return -1;
        if (b.uuid === templateProjectId) return 1;
        return a.name.localeCompare(b.name, undefined, {
          numeric: true,
          sensitivity: 'base',
        });
      });
    }
    return rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [projects, isCourseAdmin, templateProjectId]);
  const hasProjects = projectRows.length > 0;
  const isExpanded = expandedLabs.has(lab.uuid);
  const showProjectsSkeleton = isExpanded && !hasProjects && (projectsLoading || !isFetched);
  const showProjectsEmpty = isExpanded && !projectsLoading && isFetched && !hasProjects;

  // Which lab/project (if any) currently has a manager modal open.
  const [selectedLabId, setSelectedLabId] = useState<string | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  useWorkspaceConfigurationClickEvent(
    useCallback((event: CustomEvent<TTriggerWorkspaceConfigurationClickEvent<unknown>>) => {
      const payload = event.detail.data as {
        virtualLabId?: string;
        projectId?: string;
        data?: { id?: string } | null;
      } | null;
      const isManagerModal =
        event.detail.type === WorkspaceActions.VirtualLabConfiguration ||
        event.detail.type === WorkspaceActions.ProjectPreview;
      setSelectedLabId(event.detail.on && isManagerModal ? (payload?.virtualLabId ?? null) : null);
      setSelectedProjectId(
        event.detail.on && event.detail.type === WorkspaceActions.ProjectPreview
          ? (payload?.projectId ?? payload?.data?.id ?? null)
          : null
      );
    }, [])
  );

  const isSelected = selectedLabId === lab.uuid;

  // two orthogonal states shown in distinct visual channels so they never
  // compete for "current":
  // - location (URL virtual lab) -> persistent light-blue card + "Active virtual lab" note
  // - own lab                    -> "My virtual lab" note + home icon, no special fill
  // - focus (modal open)         -> primary outline ring (border-2), no fill change
  const eyebrow = isActive ? 'Active virtual lab' : isUserLab ? 'My virtual lab' : null;

  return (
    <div
      className={cn('text-primary-9 mx-3 overflow-hidden rounded-2xl border', {
        'border-[#E9F7FF]! bg-white! shadow-xs border-3!': isActive,
        'border-gray-200 bg-background': !isActive,
        'border-2! border-primary-9!': isSelected,
      })}
    >
      {/** biome-ignore lint/a11y/useSemanticElements: button can't have nested buttons */}
      <div
        role="button"
        tabIndex={-1}
        id={`virtual-lab-item-${lab.uuid}`}
        aria-label="virtual-lab-item"
        data-testid="virtual-lab-item"
        className={cn(
          'group flex cursor-pointer items-center justify-between pl-4 pr-2 py-3 transition-colors duration-150 rounded-md',
          { 'rounded-b-none': expandedLabs.has(lab.uuid) },
          {
            'bg-[#E9F7FF]! hover:bg-[#c5e8ff]! hover:border-[#c5e8ff]!': isActive,
          },
          { 'hover:bg-neutral-1': !isActive }
        )}
        onKeyDown={onToggleClick}
        onClick={onToggleClick}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2 select-none">
          {isUserLab && <RiHome8Line className="size-6 shrink-0 text-gray-400" aria-hidden />}
          <div className="flex min-w-0 flex-col">
            {eyebrow && (
              <span className="text-primary-7 truncate text-[11px] font-medium uppercase leading-none tracking-wide">
                {eyebrow}
              </span>
            )}
            <h4 className="text-primary-9 text-md line-clamp-1 truncate font-bold" title={lab.name}>
              {lab.name}
            </h4>
            {courseNotStarted && courseStartDate && (
              <span className="mt-0.5 truncate text-[11px] text-amber-600">
                Course starts {courseStartDate.toLocaleDateString()}
              </span>
            )}
          </div>
        </div>
        <div className="ml-auto flex items-center gap-1">
          <Button
            rounded
            size="sm"
            variant="outline"
            aria-label="virtual-lab-settings"
            data-testid="virtual-lab-settings"
            className={cn(
              'flex h-7 w-7 items-center justify-center rounded-full border-none bg-transparent p-0',
              'hover:shadow-sm'
            )}
            onClick={onVlabClick}
          >
            <RiSettings3Line className="size-5" />
          </Button>
          <motion.div
            animate={{ rotate: expandedLabs.has(lab.uuid) ? 180 : 0 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
          >
            {tryingToExpand.has(lab.uuid) && projectsLoading ? (
              <LoadingOutlined spin />
            ) : (
              <Button
                rounded
                size="sm"
                variant="outline"
                aria-label="virtual-lab-toggle"
                className={cn(
                  'flex h-7 w-7 items-center justify-center rounded-full border-none bg-transparent p-0',
                  'hover:shadow-sm'
                )}
                onClick={onToggleClick}
              >
                <RiArrowDownSLine className="size-6" />
              </Button>
            )}
          </motion.div>
        </div>
      </div>

      <AnimatePresence>
        {expandedLabs.has(lab.uuid) && (
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: 'auto' }}
            exit={{ height: 0 }}
            transition={{ duration: 0.15, ease: [0.4, 0, 0.2, 1] }}
            className={cn(
              'flex flex-col gap-1 overflow-hidden bg-white px-2 py-2 will-change-auto',
              {
                'rounded-b-2xl': expandedLabs.has(lab.uuid),
              }
            )}
          >
            {showProjectsSkeleton &&
              Array.from({ length: 3 }).map((_, skeletonIndex) => (
                <Skeleton
                  // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder list
                  key={`project-skeleton-${skeletonIndex}`}
                  className="h-10 w-full rounded-full"
                />
              ))}
            {hasProjects &&
              !showProjectsSkeleton &&
              projectRows.map((project, projectIndex) => {
                const isProjectActive = project.uuid === activeProjectId;
                const isProjectSelected = project.uuid === selectedProjectId;
                const isWaitlisted = project.viewerRole === Role.Waitlisted;
                // admins/owners can always click; students can click if course started or not waitlisted
                const isDisabled = isWaitlisted && courseNotStarted && !canCreateProject;

                return (
                  <motion.div
                    key={project.uuid}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: projectIndex * 0.01, duration: 0.1 }}
                    className={cn(
                      'flex w-full items-center justify-between transition-colors duration-150',
                      isDisabled ? 'cursor-default' : 'cursor-pointer'
                    )}
                  >
                    <Button
                      rounded
                      size="md"
                      variant="outline"
                      className={cn(
                        'group w-full justify-start bg-white! border shadow-none border-gray-200',
                        isDisabled
                          ? 'pointer-events-none opacity-50 text-gray-400! hover:bg-white!'
                          : 'hover:bg-gray-100! hover:text-primary-9',
                        {
                          'text-primary-8 scale-101 hover:text-primary-9 bg-gray-50! font-bold shadow-[inset_0_0_0_1px_#fff,0_0_0_1px_rgba(0,0,0,0.04)]':
                            isProjectActive && !isDisabled,
                        },
                        {
                          'border-3! border-gray-200! bg-gray-50!': isProjectSelected,
                        }
                      )}
                      title={project.name}
                      onClick={() => {
                        if (isWaitlisted && !courseNotStarted) {
                          activateWaitlistedProject(project.uuid, () =>
                            onProjectClick({ virtualLabId: lab.uuid, project })
                          );
                        } else {
                          onProjectClick({ virtualLabId: lab.uuid, project });
                        }
                      }}
                      id={`project-item-${project.uuid}`}
                      data-testid="project-item-selector"
                    >
                      <span className="line-clamp-1 truncate" title={project.name}>
                        {project.name}
                      </span>
                      <RiArrowRightSLine
                        className={cn(
                          'ml-auto',
                          isProjectActive
                            ? 'text-primary-9! translate-x-0.5'
                            : 'text-gray-300! group-hover:text-primary-9!'
                        )}
                      />
                    </Button>
                  </motion.div>
                );
              })}
            {showProjectsEmpty && (
              <div
                data-testid="space-switcher-projects-empty"
                className="rounded-xl border border-dashed border-gray-200 bg-neutral-1/40 px-3 py-5 text-center"
              >
                <p className="text-primary-8 text-sm font-medium">No projects to display</p>
                {!canCreateProject && (
                  <div className="flex flex-col items-center justify-start">
                    <p className="text-primary-8/70 mt-1 text-left text-xs font-normal">
                      You currently do not have access to any projects in this lab or permission to
                      create new ones.
                    </p>
                    <p className="text-primary-8/70 mt-1 text-left text-xs font-normal">
                      Reach out to the lab owner for access or project creation permissions.
                    </p>
                  </div>
                )}
              </div>
            )}
            {canCreateProject && (
              <div className={cn('flex justify-end', hasProjects ? 'mt-1' : 'mt-2')}>
                <Button
                  rounded
                  size="md"
                  variant="outline"
                  className={cn(
                    'border-gray-200 text-gray-500 hover:text-primary-9 hover:bg-gray-50!',
                    'min-w-32 justify-between rounded-full bg-white px-4 text-sm font-semibold'
                  )}
                  onClick={onCreateProject}
                  data-testid="add-project-btn"
                >
                  Add project
                  <PlusOutlined className="ml-3 text-sm" />
                </Button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
