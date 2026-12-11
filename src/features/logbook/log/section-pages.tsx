import { isNil, isNotNil } from 'es-toolkit';
import { useState, useSyncExternalStore } from 'react';

import { PageKind } from '@/api/logbook/types';
import { useDeleteSection, useRenamePage } from '@/features/logbook/api/pages';
import { CardMenu, RenameField } from '@/features/logbook/board/rail';
import { moveFocus } from '@/features/logbook/helpers';
import { useLogContext } from '@/features/logbook/log/context';
import { DeletePageDialog } from '@/features/logbook/log/delete-page-dialog';
import { FocusAxis } from '@/features/logbook/types';
import { Icon } from '@/ui/molecules/icon';

import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { IPage } from '@/api/logbook/types';
import type { ISectionPagesProps, IUnseenEdit } from '@/features/logbook/types';

const ROW =
  'flex h-8 w-full items-center gap-2 rounded-full border-0 bg-transparent pr-9 pl-3 text-left text-[13px] font-semibold text-primary-9 transition-colors duration-150 hover:bg-fill-pill-hover aria-[current=page]:bg-primary-0 aria-[current=page]:font-bold';
const DOTS =
  'absolute top-1 right-1 grid size-6 place-items-center rounded-full border-0 bg-transparent text-neutral-4 opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-fill-2 data-[state=open]:opacity-100';
const FIELD = 'h-8 rounded-full px-3 text-[13px] font-semibold';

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

/**
 * The pages of a log made when a section was a page of its own. New logs have one page, with
 * `##` sections, so they never show this list; it keeps the older ones navigable and lets
 * people rename or delete a section page. No page is added here.
 */
export function SectionPages({ pages, current, edits, onOpen }: ISectionPagesProps) {
  const { project, logId } = useLogContext();
  const unseen = useSyncExternalStore(edits.subscribe, () => edits.snapshot().unseen);
  const rename = useRenamePage(logId, project);
  const remove = useDeleteSection(logId, project);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<IPage | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const main = pages.find((page) => page.kind === PageKind.Main);
  const stopOf = (page: IPage): number => (page.id === current ? 0 : -1);

  const rowKeys = (event: ReactKeyboardEvent<HTMLButtonElement>): void => {
    const rows = event.currentTarget
      .closest('ul')
      ?.querySelectorAll<HTMLElement>('[data-page-row]');
    const to = moveFocus({
      items: [...(rows ?? [])],
      from: event.currentTarget,
      key: event.key,
      axis: FocusAxis.Column,
    });
    if (isNil(to)) return;
    event.preventDefault();
    const page = pages.find((p) => p.id === to.dataset['pageRow']);
    if (isNotNil(page)) onOpen(page);
  };
  const saveTitle = (page: IPage, title: string): void => {
    setRenaming(null);
    setFailed(null);
    rename
      .mutateAsync({ page, title })
      .catch((error: unknown) =>
        setFailed(error instanceof Error ? error.message : 'The page was not renamed.')
      );
  };
  const removePage = (page: IPage): Promise<unknown> =>
    remove.mutateAsync(page.id).then(() => {
      if (page.id === current && isNotNil(main)) onOpen(main);
    });

  const row = (page: IPage) => (
    <button
      type="button"
      className={ROW}
      aria-current={page.id === current ? 'page' : undefined}
      title={page.title}
      tabIndex={stopOf(page)}
      data-page-row={page.id}
      onClick={() => onOpen(page)}
      onDoubleClick={page.kind === PageKind.Main ? undefined : () => setRenaming(page.id)}
      onKeyDown={rowKeys}
    >
      <span className="flex flex-none text-neutral-4">
        <Icon name={page.kind === PageKind.Main ? 'home' : 'page'} size={14} />
      </span>
      <span className="min-w-0 truncate">{page.title}</span>
      <EditDot edit={unseen[page.id]} />
    </button>
  );

  return (
    <>
      <ul className="m-0 flex list-none flex-col gap-0.5 p-0" aria-label="Pages">
        {pages.map((page) =>
          page.kind === PageKind.Main ? (
            <li key={page.id}>{row(page)}</li>
          ) : (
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
                  {row(page)}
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
          )
        )}
      </ul>
      {isNil(failed) ? null : (
        <p className="m-0 pl-3 text-[12px] font-semibold text-destructive" role="alert">
          {failed}
        </p>
      )}
      {isNil(deleting) ? null : (
        <DeletePageDialog
          page={deleting}
          onDelete={() => removePage(deleting)}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}
