import { useQuery } from '@tanstack/react-query';
import { NodeViewWrapper } from '@tiptap/react';
import { isNil, isNotNil } from 'es-toolkit';
import { Suspense, useState } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { match } from 'ts-pattern';

import { EntityTypeDict } from '@/api/entitycore/types';
import {
  cardTypeOf,
  coreTypeOf,
  entityConfigOf,
  entityQuery,
  routeOfType,
} from '@/features/logbook/api/entities';
import { lookOfType } from '@/features/logbook/editor/blocks/entity-look';
import { EntityThumbnail } from '@/features/logbook/editor/blocks/entity-thumbnail';
import { ViewerMessage } from '@/features/logbook/editor/blocks/viewer-3d/frame';
import {
  replayTypeOf,
  SimulationReplay,
  useViewTarget,
  Viewer3d,
} from '@/features/logbook/editor/blocks/viewers-3d';
import { Bone } from '@/features/logbook/elements/skeletons';
import { dateOf } from '@/features/logbook/helpers';
import { useEntityDetail, useEntityPicker, useLogContext } from '@/features/logbook/log/context';
import { CardView } from '@/features/logbook/types';
import { DISMISSABLE_ATTRIBUTE } from '@/hooks/use-dismiss-on-outside-interaction';
import { Icon, isIconName } from '@/ui/molecules/icon';
import { cn } from '@/utils/css-class';

import type { NodeViewProps } from '@tiptap/react';
import type { IViewTarget, TCardView } from '@/features/logbook/types';
import type { TIconName } from '@/ui/molecules/icon';

const ACTION =
  'grid size-7 flex-none place-items-center rounded-full border-0 bg-transparent text-neutral-4 transition-colors duration-150 hover:bg-white hover:text-primary-9';

interface IViewOption {
  readonly view: TCardView;
  readonly icon: TIconName;
  /** The button's text while its view is shut, and while it is shown. */
  readonly openLabel: string;
  readonly closeLabel: string;
}

const MODEL_3D: IViewOption = {
  view: CardView.Model,
  icon: 'cube',
  openLabel: 'View in 3D',
  closeLabel: 'Close 3D',
};
const CIRCUIT: IViewOption = {
  view: CardView.Model,
  icon: 'circuit',
  openLabel: 'Circuit',
  closeLabel: 'Close circuit',
};
const REPLAY: IViewOption = {
  view: CardView.Replay,
  icon: 'simulation',
  openLabel: 'Replay',
  closeLabel: 'Close replay',
};

/** The buttons of a card: its 3D view, and for a simulation also its replay. */
function viewsOf(target: IViewTarget | null, replayType: string | null): readonly IViewOption[] {
  if (isNil(target)) return [];
  if (isNil(replayType)) return [MODEL_3D];
  return [target.type === EntityTypeDict.Circuit ? CIRCUIT : MODEL_3D, REPLAY];
}

export function EntityView({ node, selected, updateAttributes, deleteNode }: NodeViewProps) {
  const { project } = useLogContext();
  const openPicker = useEntityPicker();
  // The picker is null wherever the page can't be edited; `editor.isEditable` would go stale here.
  const canEdit = isNotNil(openPicker);
  const savedType = String(node.attrs['type']);
  const entityId = String(node.attrs['entityId']);
  const label = String(node.attrs['label']);
  const entity = useQuery(entityQuery(savedType, entityId, project));
  const type = cardTypeOf(savedType, entity.data);
  const look = lookOfType(type);
  const known = isNotNil(entityConfigOf(type)) || isNotNil(routeOfType(type));
  const [view, setView] = useState<TCardView>(CardView.Shut);

  const region = entity.data?.brain_region?.name ?? (known ? null : 'Not in this catalogue');
  const species = entity.data?.subject?.species?.name;
  const by = entity.data?.created_by?.pref_label;
  const created = entity.data?.creation_date;
  const date = isNil(created) ? null : dateOf(created);
  const missing = entity.isError || !known;
  const viewTarget = useViewTarget({ type, entityId, entity: entity.data, project });
  const target = entity.isError ? null : viewTarget;
  const replayType = replayTypeOf(type);
  const views = viewsOf(target, replayType);
  const openDetail = useEntityDetail();
  const hasDetail = isNotNil(openDetail) && isNotNil(coreTypeOf(type)) && !entity.isError;

  const name = entity.data?.name ?? label;
  const where = [region, species].filter(Boolean).join(' · ');

  return (
    <NodeViewWrapper
      className="group/entity @container/entity relative mx-0 mt-[10px] mb-[14px] overflow-hidden rounded-2xl border border-rule bg-fill-card text-primary-9 transition-colors duration-150 hover:bg-fill-card-hover"
      data-selected={selected}
      contentEditable={false}
    >
      <div className="flex items-stretch">
        <div className="flex min-w-0 flex-1 items-start gap-3 px-4 py-[14px]">
          <span
            className="grid size-10 flex-none place-items-center rounded-xl"
            style={{ background: look.tint, color: look.colour }}
          >
            <Icon name={known && isIconName(type) ? type : 'cube'} size={20} stroke={1.8} />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="inline-flex h-5 flex-none items-center rounded-full px-2 text-[11px] font-bold tracking-[0.04em] whitespace-nowrap uppercase"
                style={{ background: look.tint, color: look.colour }}
              >
                {look.label}
              </span>
              <div
                className={cn(
                  'ml-auto flex flex-none gap-0.5 opacity-0 transition-opacity duration-150 group-focus-within/entity:opacity-100 group-hover/entity:opacity-100 pointer-coarse:opacity-100',
                  selected && 'opacity-100'
                )}
              >
                {hasDetail ? (
                  <button
                    type="button"
                    className={ACTION}
                    aria-label={`Show details of ${label}`}
                    title="Show details"
                    // A launcher of the panel: pressing it swaps the entity instead of closing the panel.
                    {...{ [DISMISSABLE_ATTRIBUTE]: '' }}
                    onClick={() => openDetail?.({ type, entityId })}
                  >
                    <Icon name="arrowUpRight" size={15} stroke={2.2} />
                  </button>
                ) : null}
                {canEdit ? (
                  <>
                    <button
                      type="button"
                      className={ACTION}
                      aria-label={`Replace ${label}`}
                      title="Replace"
                      onClick={() =>
                        openPicker((picked) =>
                          updateAttributes({
                            type: picked.type,
                            entityId: picked.id,
                            label: picked.name,
                          })
                        )
                      }
                    >
                      <Icon name="replace" size={15} stroke={2.2} />
                    </button>
                    <button
                      type="button"
                      className={cn(ACTION, 'hover:bg-destructive/10 hover:text-destructive')}
                      aria-label={`Remove ${label} from the page`}
                      title="Remove"
                      onClick={() => deleteNode()}
                    >
                      <Icon name="trash" size={15} stroke={2} />
                    </button>
                  </>
                ) : null}
              </div>
            </div>
            <div
              className="line-clamp-2 text-[16px] leading-[1.3] font-bold [overflow-wrap:anywhere]"
              title={name}
            >
              {name}
            </div>
            {isNil(region) ? null : (
              <div className="truncate text-[12px] leading-[1.4] text-neutral-4" title={where}>
                {where}
              </div>
            )}
            <div className="text-[12px] leading-[1.4] text-neutral-4">
              {match({ missing, error: entity.isError, pending: entity.isPending })
                .with(
                  { missing: true, error: true },
                  () => 'Not found in this project, or no access'
                )
                .with({ missing: true }, () => 'Shown with the generic card')
                .with({ pending: true }, () => (
                  <Bone className="my-[4px] h-2.5 w-40 animate-pulse" />
                ))
                .otherwise(() => `Created by ${by ?? 'unknown'}${isNil(date) ? '' : ` · ${date}`}`)}
            </div>
            {isNotNil(target) ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {views.map((option) => {
                  const on = view === option.view;
                  return (
                    <button
                      key={option.view}
                      type="button"
                      className="inline-flex h-8 items-center gap-1.5 rounded-full border-0 px-3 text-[12.5px] font-bold text-white transition-[filter] duration-150 hover:brightness-110"
                      aria-pressed={on}
                      style={{ background: on ? 'var(--color-primary-9)' : look.colour }}
                      onClick={() => setView(on ? CardView.Shut : option.view)}
                    >
                      <Icon name={option.icon} size={14} />
                      {on ? option.closeLabel : option.openLabel}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
        </div>
        {entity.isSuccess ? <EntityThumbnail entity={entity.data} project={project} /> : null}
      </div>
      {isNil(target) || view === CardView.Shut ? null : (
        <ErrorBoundary
          key={view}
          fallback={<ViewerMessage text="This view can't be shown here." />}
        >
          <Suspense fallback={<ViewerMessage text="Loading the view…" />}>
            {view === CardView.Replay && isNotNil(replayType) ? (
              <SimulationReplay type={replayType} entityId={entityId} project={project} />
            ) : (
              <Viewer3d target={target} project={project} />
            )}
          </Suspense>
        </ErrorBoundary>
      )}
    </NodeViewWrapper>
  );
}
