import { isNil, isNotNil } from 'es-toolkit';
import { useState, useSyncExternalStore } from 'react';

import { PageKind } from '@/api/logbook/types';
import {
  pageToShow,
  useCreateSection,
  useDeleteSection,
  usePages,
  useRenamePage,
} from '@/features/logbook/api/pages';
import { CardMenu, RenameField } from '@/features/logbook/board/rail';
import { moveFocus } from '@/features/logbook/helpers';
import { DeletePageDialog } from '@/features/logbook/log/delete-page-dialog';
import { FocusAxis } from '@/features/logbook/types';
import { Icon } from '@/ui/molecules/icon';

import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { IPage } from '@/api/logbook/types';
import type { IPageOutlineProps, IUnseenEdit } from '@/features/logbook/types';

const ROW =
  'flex h-9 w-full items-center gap-2 rounded-full border-0 bg-transparent pr-9 pl-3 text-left text-[13px] font-semibold text-primary-9 transition-colors duration-150 hover:bg-fill-pill-hover aria-[current=page]:bg-primary-0 aria-[current=page]:font-bold';
const DOTS =
  'absolute top-1.5 right-1 grid size-6 place-items-center rounded-full border-0 bg-transparent text-neutral-4 opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-fill-2 data-[state=open]:opacity-100';
const FIELD = 'h-9 rounded-full px-3 text-[13px] font-semibold';
const ADD =
  'flex h-9 w-full items-center gap-2 rounded-full border border-primary-2 bg-primary-0 pl-3 text-left text-[13px] font-semibold text-primary-6 transition-colors duration-150 hover:bg-primary-1/50';

function EditDot({ edit }: { readonly edit: IUnseenEdit | undefined }) {
  if (isNil(edit)) return null;
  const by = `Edited by ${edit.actors.map((actor) => actor.name).join(', ')}`;
  return (
    <span
      className="ml-auto size-2 flex-none rounded-full bg-primary-6"
      role="img"
      aria-label={by}
      title={by}
    />
  );
}

export function PageOutline(props: IPageOutlineProps) {
  const { project, logId, logName, edits } = props;
  const unseen = useSyncExternalStore(edits.subscribe, () => edits.snapshot().unseen);
  const pages = usePages(logId, project);
  const create = useCreateSection(logId, project);
  const rename = useRenamePage(logId, project);
  const remove = useDeleteSection(logId, project);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<IPage | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const list = pages.data ?? [];
  if (list.length === 0) return null;
  const current = pageToShow(list, props.pageId);
  const main = list.find((p) => p.kind === PageKind.Main);
  const stopOf = (page: IPage): number => (page.id === current?.id ? 0 : -1);
  const rowKeys = (event: ReactKeyboardEvent<HTMLButtonElement>): void => {
    const rows = event.currentTarget
      .closest('ul')
      ?.querySelectorAll<HTMLElement>('[data-page-row]');
    const from = event.currentTarget;
    const to = moveFocus({
      items: [...(rows ?? [])],
      from,
      key: event.key,
      axis: FocusAxis.Column,
    });
    if (isNil(to)) return;
    event.preventDefault();
    const page = list.find((p) => p.id === to.dataset['pageRow']);
    if (isNotNil(page)) props.onOpen(page, { replace: true });
  };
  const fail = (error: unknown): void =>
    setFailed(error instanceof Error ? error.message : 'It did not work.');

  const add = (title: string, key: string): void => {
    setFailed(null);
    create
      .mutateAsync({ title, key })
      .then((page) => {
        setAdding(null);
        props.onOpen(page, { edit: true });
      })
      .catch(fail);
  };
  const saveTitle = (page: IPage, title: string): void => {
    setRenaming(null);
    setFailed(null);
    rename.mutateAsync({ page, title }).catch(fail);
  };
  const removeSection = (page: IPage): Promise<unknown> =>
    remove.mutateAsync(page.id).then(() => {
      if (current?.id === page.id && isNotNil(main)) props.onOpen(main);
    });

  return (
    <div className="flex flex-col pb-1">
      <ul className="m-0 flex list-none flex-col gap-1 p-0" aria-label={`Pages of ${logName}`}>
        {isNil(main) ? null : (
          <li>
            <button
              type="button"
              className={ROW}
              aria-current={main.id === current?.id ? 'page' : undefined}
              title={`${main.title} page of ${logName}`}
              tabIndex={stopOf(main)}
              data-page-row={main.id}
              onClick={() => props.onOpen(main)}
              onKeyDown={rowKeys}
            >
              <span className="flex flex-none text-neutral-4">
                <Icon name="home" size={14} />
              </span>
              <span className="min-w-0 truncate">{main.title}</span>
              <EditDot edit={unseen[main.id]} />
            </button>
          </li>
        )}
        {list
          .filter((page) => page.kind === PageKind.Section)
          .map((page) => (
            <li key={page.id} className="group relative">
              {renaming === page.id ? (
                <RenameField
                  name={page.title}
                  label="Name of the page"
                  className={FIELD}
                  onSave={(title) => saveTitle(page, title)}
                  onCancel={() => setRenaming(null)}
                />
              ) : (
                <>
                  <button
                    type="button"
                    className={ROW}
                    aria-current={page.id === current?.id ? 'page' : undefined}
                    title={page.title}
                    tabIndex={stopOf(page)}
                    data-page-row={page.id}
                    onClick={() => props.onOpen(page)}
                    onDoubleClick={() => setRenaming(page.id)}
                    onKeyDown={rowKeys}
                  >
                    <span className="flex flex-none text-neutral-4">
                      <Icon name="page" size={14} />
                    </span>
                    <span className="min-w-0 truncate">{page.title}</span>
                    <EditDot edit={unseen[page.id]} />
                  </button>
                  <CardMenu
                    name={page.title}
                    deleteLabel="Delete page"
                    onRename={() => setRenaming(page.id)}
                    onDelete={() => setDeleting(page)}
                  >
                    <button
                      type="button"
                      className={DOTS}
                      aria-label={`Actions for ${page.title}`}
                      tabIndex={stopOf(page)}
                    >
                      <Icon name="dots" size={14} stroke={2.4} />
                    </button>
                  </CardMenu>
                </>
              )}
            </li>
          ))}
        <li>
          {isNil(adding) ? (
            <button
              type="button"
              className={ADD}
              onClick={() => {
                setFailed(null);
                setAdding(crypto.randomUUID());
              }}
            >
              <Icon name="plus" size={14} stroke={2.4} />
              Add a page
            </button>
          ) : (
            <RenameField
              name=""
              label="Name of the new page"
              placeholder="Page name, then Enter"
              className={FIELD}
              onSave={(title) => add(title, adding)}
              onCancel={() => setAdding(null)}
            />
          )}
        </li>
      </ul>
      {isNil(failed) ? null : (
        <p className="m-0 pl-3 text-[12px] font-semibold text-destructive" role="alert">
          {failed}
        </p>
      )}
      {isNil(deleting) ? null : (
        <DeletePageDialog
          page={deleting}
          logName={logName}
          onDelete={() => removeSection(deleting)}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}
