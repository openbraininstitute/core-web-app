import { useQueries, useQuery } from '@tanstack/react-query';
import { useEditorState } from '@tiptap/react';
import { isNotNil } from 'es-toolkit';
import { useDeferredValue, useMemo, useState } from 'react';

import {
  cardTypeOf,
  coreTypeOf,
  entityConfigOf,
  entityQuery,
  routeOfType,
} from '@/features/logbook/api/entities';
import { SearchField } from '@/features/logbook/board/rail';
import { lookOfType } from '@/features/logbook/editor/blocks/entity-look';
import { useEntityDetail, useLogContext } from '@/features/logbook/log/context';
import { linkedEntitiesOf, searchLinkedEntities } from '@/features/logbook/log/linked-entities';
import { DISMISSABLE_ATTRIBUTE } from '@/hooks/use-dismiss-on-outside-interaction';
import { Icon, isIconName } from '@/ui/molecules/icon';
import { cn } from '@/utils/css-class';

import type { UseQueryResult } from '@tanstack/react-query';
import type { IEntitiesTabProps, IEntity, ILinkedEntity } from '@/features/logbook/types';

const NOTE = 'px-1 text-[13px] leading-normal text-neutral-4';

const namesOf = (records: readonly UseQueryResult<IEntity>[]): readonly (string | undefined)[] =>
  records.map((record) => record.data?.name);

function EntityCard({
  entity,
  onShow,
}: {
  readonly entity: ILinkedEntity;
  readonly onShow: () => void;
}) {
  const { project } = useLogContext();
  const openDetail = useEntityDetail();
  const { type: savedType, entityId, label } = entity;
  const record = useQuery({ ...entityQuery(savedType, entityId, project), retryOnMount: false });
  const type = cardTypeOf(savedType, record.data);
  const look = lookOfType(type);
  const known = isNotNil(entityConfigOf(type)) || isNotNil(routeOfType(type));
  const name = record.data?.name ?? label;
  const hasDetail = isNotNil(openDetail) && isNotNil(coreTypeOf(type)) && !record.isError;
  return (
    <li className="flex items-center gap-1 rounded-[14px] bg-fill-card pr-2 transition-colors duration-150 hover:bg-fill-card-hover">
      <button
        type="button"
        className="flex min-w-0 flex-1 items-center gap-3 rounded-[14px] p-2.5 text-left"
        title={`Show ${name} in the page`}
        onClick={onShow}
      >
        <span
          className="grid size-10 flex-none place-items-center rounded-xl"
          style={{ background: look.tint, color: look.colour }}
        >
          <Icon name={known && isIconName(type) ? type : 'cube'} size={20} stroke={1.8} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate text-[14px] font-semibold text-primary-9">{name}</span>
          <span className="truncate text-[12px] text-neutral-4">{look.label}</span>
        </span>
      </button>
      {hasDetail ? (
        <button
          type="button"
          className="grid size-8 flex-none place-items-center rounded-full bg-white text-primary-9 transition-[background-color,color] duration-150 ease-[ease] hover:bg-primary-9 hover:text-white"
          aria-label={`Show details of ${name}`}
          title="Show details"
          {...{ [DISMISSABLE_ATTRIBUTE]: '' }}
          onClick={() => openDetail?.({ type, entityId })}
        >
          <Icon name="arrowUpRight" size={14} stroke={2.2} />
        </button>
      ) : null}
    </li>
  );
}

/** The entities linked in the open page, read from its live document. */
export function EntitiesTab({ editor, onShow }: IEntitiesTabProps) {
  const doc = useEditorState({
    editor,
    selector: ({ editor: current }) => current.state.doc,
    equalityFn: (a, b) => a === b,
  });
  const { project } = useLogContext();
  const [search, setSearch] = useState('');
  const query = useDeferredValue(search);
  const all = useMemo(() => linkedEntitiesOf(doc), [doc]);
  const names = useQueries({
    queries: all.map(({ type, entityId }) => ({
      ...entityQuery(type, entityId, project),
      retryOnMount: false,
    })),
    combine: namesOf,
  });
  const shown = useMemo(
    () => searchLinkedEntities(all, query, (entity, index) => names[index] ?? entity.label),
    [all, query, names]
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="px-5 pt-4 pb-3">
        <SearchField
          value={search}
          onSearch={setSearch}
          label="Search the entities of this page"
          placeholder={
            all.length === 0
              ? "Search this page's entities..."
              : `Search ${all.length} ${all.length === 1 ? 'entity' : 'entities'} of this page...`
          }
          className="h-9 bg-soft pl-3"
        />
      </div>
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-5 pb-10">
        {all.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
            <span className="grid size-12 place-items-center rounded-2xl bg-soft text-neutral-4">
              <Icon name="link" size={22} />
            </span>
            <strong className="text-[15px]">No entities in this page yet</strong>
            <p className={cn(NOTE, 'max-w-[280px]')}>
              Entities linked with Insert, or by an agent, show up here.
            </p>
          </div>
        ) : null}
        {all.length > 0 && shown.length === 0 ? (
          <p className={NOTE}>No entity matches “{query.trim()}”.</p>
        ) : null}
        {shown.length > 0 ? (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {shown.map((entity) => (
              <EntityCard
                key={`${entity.type}:${entity.entityId}`}
                entity={entity}
                onShow={() => onShow(entity.at)}
              />
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
