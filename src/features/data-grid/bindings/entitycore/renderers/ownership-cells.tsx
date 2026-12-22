import { GlobalOutlined, TeamOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';

import { getProject } from '@/api/virtual-lab-svc/queries/project';
import {
  OTHER_PROJECT_HINT,
  ownershipOf,
  ProjectOwnershipBadge,
  ProjectOwnershipLabel,
  shownVisibilities,
  toggledVisibility,
  Visibility,
  VisibilityHint,
  VisibilityLabel,
  visibilityFilterEntry,
  visibilityOf,
} from '@/features/data-grid/bindings/entitycore/columns/ownership';
import { GridActionType } from '@/features/data-grid/core';
import { GRID_NESTED_OVERLAY_Z_CLASS } from '@/features/data-grid/react/molecules-theme';
import { useGridState } from '@/features/data-grid/react/use-grid-state';
import { EMPTY_PLACEHOLDER } from '@/features/data-grid/renderers/aggrid/empty-cell';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { IconBadge } from '@/ui/molecules/icon-badge';
import { IconBadgeTone } from '@/ui/molecules/icon-badge/helpers';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/molecules/tooltip';
import { openSpaceSwitcher } from '@/ui/segments/workspaces/space-switcher/event';
import { keyBuilder } from '@/ui/use-query-keys/workspace';
import { cn } from '@/utils/css-class';

import type { ComponentType, ReactElement } from 'react';
import type { EntityAuthorization } from '@/api/entitycore/types/shared/global';
import type { TVisibility } from '@/features/data-grid/bindings/entitycore/columns/ownership';
import type { ICellRendererProps, IHeaderRendererProps } from '@/features/data-grid/react';

export {
  PROJECT_OWNERSHIP_RENDERER,
  VISIBILITY_HEADER_RENDERER,
  VISIBILITY_RENDERER,
} from '@/features/data-grid/bindings/entitycore/columns/ownership';

/** Delay before a tooltip opens, so sweeping down the column does not flash one per row. */
const TOOLTIP_DELAY_MS = 200;
const VISIBILITY_ICON: Record<TVisibility, ComponentType> = {
  [Visibility.Public]: GlobalOutlined,
  [Visibility.Private]: TeamOutlined,
};
const VISIBILITY_ICON_CLASS: Record<TVisibility, string> = {
  [Visibility.Public]: 'text-scope-public-mark',
  [Visibility.Private]: 'text-primary-4',
};
const MUTED_ON_GREYED_ROW = 'in-[.filtered-out]:opacity-50';

type TOwnershipRow = ICellRendererProps<Partial<EntityAuthorization>>;

/** This project as a badge; another project's row as quiet text, explained in a tooltip. */
export function ProjectOwnershipCell({ row }: TOwnershipRow) {
  const { projectId } = useWorkspace();
  const ownership = row ? ownershipOf(row, projectId) : null;
  if (!ownership) return EMPTY_PLACEHOLDER;
  const badge = ProjectOwnershipBadge[ownership];
  return (
    <div
      data-testid="project-ownership-mark"
      data-ownership={ownership}
      className={cn('flex h-full w-full items-center', MUTED_ON_GREYED_ROW)}
    >
      {badge ? (
        <IconBadge icon={badge.icon} tone={badge.tone}>
          {ProjectOwnershipLabel[ownership]}
        </IconBadge>
      ) : (
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="inline-flex">
              <IconBadge icon={null} tone={IconBadgeTone.Quiet}>
                {ProjectOwnershipLabel[ownership]}
              </IconBadge>
            </span>
          </TooltipTrigger>
          <TooltipContent showArrow side="right">
            {OTHER_PROJECT_HINT}
          </TooltipContent>
        </Tooltip>
      )}
    </div>
  );
}

/** Rendered only while its tooltip is open, so the project is fetched on demand. */
function ProjectName() {
  const { virtualLabId, projectId } = useWorkspace();
  const { data: project } = useQuery({
    queryKey: keyBuilder.getWorkspace({ virtualLabId, projectId }),
    queryFn: () => getProject({ virtualLabId, projectId }),
    enabled: !!virtualLabId && !!projectId,
    staleTime: Number.POSITIVE_INFINITY,
  });
  return <span className="font-semibold">Project{project?.name ? `: ${project.name}` : ''}</span>;
}

/** What a visibility means, in a tooltip below its icon. `canChangeProject` adds "Change project". */
function VisibilityTooltip({
  visibility,
  canChangeProject = false,
  note,
  children,
}: {
  visibility: TVisibility;
  canChangeProject?: boolean;
  /** why the toggle cannot be clicked now */
  note?: string;
  children: ReactElement;
}) {
  return (
    <Tooltip delayDuration={TOOLTIP_DELAY_MS}>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent
        side="bottom"
        sideOffset={6}
        data-testid="visibility-hint"
        className={cn(
          GRID_NESTED_OVERLAY_Z_CLASS,
          'flex max-w-56 flex-col items-start gap-1 px-2.5 py-1.5 text-xs text-wrap'
        )}
      >
        {visibility === Visibility.Public ? (
          <span className="font-semibold">{VisibilityLabel[Visibility.Public]}</span>
        ) : (
          <ProjectName />
        )}
        <span>{VisibilityHint[visibility]}</span>
        {note ? <span className="text-primary-2">{note}</span> : null}
        {canChangeProject && visibility === Visibility.Private ? (
          <button
            type="button"
            onClick={openSpaceSwitcher}
            className="bg-white text-primary-9 hover:bg-primary-1 mt-0.5 rounded-full px-2.5 py-0.5 font-semibold transition-colors"
          >
            Change project
          </button>
        ) : null}
      </TooltipContent>
    </Tooltip>
  );
}

/** The globe for public data, people for the project's private data. */
function VisibilityIcon({ visibility }: { visibility: TVisibility }) {
  const Mark = VISIBILITY_ICON[visibility];
  return (
    <span className={cn('inline-flex text-[18px]', VISIBILITY_ICON_CLASS[visibility])}>
      <Mark />
    </span>
  );
}

/** A row's visibility as its icon, explained on hover. */
export function VisibilityCell({ row }: TOwnershipRow) {
  const visibility = row ? visibilityOf(row) : null;
  if (!visibility) return EMPTY_PLACEHOLDER;
  return (
    <div
      data-testid="visibility-mark"
      data-visibility={visibility}
      className={cn('flex h-full w-full items-center justify-center', MUTED_ON_GREYED_ROW)}
    >
      <VisibilityTooltip visibility={visibility}>
        <span aria-label={VisibilityLabel[visibility]} role="img" className="inline-flex">
          <VisibilityIcon visibility={visibility} />
        </span>
      </VisibilityTooltip>
    </div>
  );
}

/** One toggle per visibility in place of the column's label and filter; one always stays on. */
export function VisibilityHeader({ columnId, ctx }: IHeaderRendererProps) {
  const state = useGridState(ctx.controller);
  const shown = shownVisibilities(state.filters[columnId]?.value);
  return (
    <fieldset
      aria-label="Visibility"
      className="flex h-full w-full min-w-0 items-center justify-center gap-1"
    >
      {Object.values(Visibility).map((visibility) => {
        const isOn = shown.includes(visibility);
        const next = toggledVisibility(shown, visibility);
        return (
          <VisibilityTooltip
            key={visibility}
            visibility={visibility}
            note={next ? undefined : 'One of the two always stays shown.'}
            canChangeProject
          >
            <button
              type="button"
              aria-pressed={isOn}
              // aria-disabled, not disabled: a disabled button gets no hover, so no tooltip says why
              aria-disabled={!next}
              aria-label={VisibilityLabel[visibility]}
              data-testid={`visibility-toggle-${visibility}`}
              onClick={() =>
                next &&
                ctx.controller.store.dispatch({
                  type: GridActionType.SetFilter,
                  columnId,
                  entry: visibilityFilterEntry(columnId, next),
                  keepSelection: true,
                })
              }
              className={cn(
                'flex size-6 items-center justify-center rounded-full transition-colors',
                'focus-visible:ring-primary-6 outline-none focus-visible:ring-2',
                !next && 'cursor-not-allowed',
                !isOn && 'opacity-35 grayscale',
                !isOn && next && 'hover:bg-neutral-1 hover:opacity-70'
              )}
            >
              <VisibilityIcon visibility={visibility} />
            </button>
          </VisibilityTooltip>
        );
      })}
    </fieldset>
  );
}
