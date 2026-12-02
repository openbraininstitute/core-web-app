import { EditorContent } from '@tiptap/react';
import { isNil, isNotNil } from 'es-toolkit';
import { LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';

import { PageKind } from '@/api/logbook/types';
import { SPRING_UNFOLD } from '@/constants/motion';
import { useDeleteLog, useUpdateLog } from '@/features/logbook/api/research-logs';
import { SHOW_ON_TITLE_HOVER } from '@/features/logbook/constants';
import { IconTip } from '@/features/logbook/elements/icon-tip';
import { UnfoldTitle } from '@/features/logbook/elements/unfold-title';
import { dateOf } from '@/features/logbook/helpers';
import { useLogRail } from '@/features/logbook/log/context';
import { DeleteLogDialog } from '@/features/logbook/log/delete-log-dialog';
import { LogDetailsDialog } from '@/features/logbook/log/log-details-dialog';
import { navigate, pathOf } from '@/features/logbook/router';
import { Layout, TitleClamp, TitleTag, ViewMode } from '@/features/logbook/types';
import { Icon } from '@/ui/molecules/icon';
import { cn } from '@/utils/css-class';

import type { ILogShared } from '@/features/logbook/types';

export function ReadCard(props: ILogShared) {
  const { log, project, editor } = props;
  const narrow = props.layout === Layout.Narrow;
  const remove = useDeleteLog(project);
  const update = useUpdateLog(project);
  const [editingName, setEditingName] = useState(false);
  const title = log?.name ?? 'Research log';
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const reduce = useReducedMotion();
  const rail = useLogRail();
  const deleteLog = (): void => {
    if (isNotNil(log)) setConfirmingDelete(true);
  };
  return (
    <section
      className="logbook-card relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
      aria-label={title}
    >
      {/* The title unfolds in place: the page under it slides down with it (same LayoutGroup). */}
      <LayoutGroup>
        <header
          className="flex items-start gap-3 px-6 py-3 data-[narrow=true]:px-2.5 data-[narrow=true]:py-2"
          data-narrow={narrow}
        >
          {narrow ? (
            <IconTip label="Pages, artifacts and history">
              <button
                type="button"
                className="grid size-10 flex-none place-items-center rounded-full bg-white text-primary-9 shadow-back-btn"
                aria-label="Open pages, artifacts and history"
                onClick={props.onOpenList}
              >
                <Icon name="menu" size={16} />
              </button>
            </IconTip>
          ) : null}
          {/* The rail holds the way back; while it is shut, the way back is here. */}
          {!narrow && rail?.shown === false ? (
            <IconTip label="All research logs">
              <button
                type="button"
                className="grid size-10 flex-none place-items-center rounded-full bg-white text-primary-9 shadow-back-btn"
                aria-label="All research logs"
                onClick={props.onBack}
              >
                <Icon name="arrowLeft" size={16} />
              </button>
            </IconTip>
          ) : null}
          {/* At most 60% of the row; the pencil follows the title's end, shown on hover. */}
          <div className="group/title mr-auto flex max-w-[60%] min-w-0 items-start gap-3 self-center">
            <UnfoldTitle
              as={TitleTag.H1}
              clamp={TitleClamp.OneLine}
              text={title}
              className="m-0 text-[24px] leading-8 font-bold break-words"
            />
            <IconTip label="Edit name and description">
              <button
                type="button"
                className={cn('logbook-icon-btn size-8 flex-none', SHOW_ON_TITLE_HOVER)}
                aria-label="Edit name and description"
                disabled={isNil(log)}
                onClick={() => setEditingName(true)}
              >
                <Icon name="pencil" size={15} />
              </button>
            </IconTip>
          </div>
          <IconTip label="Edit">
            <button
              type="button"
              className="grid size-10 flex-none place-items-center rounded-full text-white disabled:opacity-50 bg-primary-9 shadow-navy-btn"
              aria-label="Edit"
              onClick={() => props.onMode(ViewMode.Edit)}
            >
              <Icon name="pencil" size={16} />
            </button>
          </IconTip>
          <IconTip label="Delete">
            <button
              type="button"
              className="grid size-10 flex-none place-items-center rounded-full text-white disabled:opacity-50 bg-destructive shadow-red-btn"
              aria-label="Delete"
              disabled={isNil(log) || remove.isPending}
              onClick={deleteLog}
            >
              <Icon name="trash" size={16} />
            </button>
          </IconTip>
        </header>
        {/* The rule under the header rides with the page, so it slides too when the title unfolds. */}
        <motion.div
          layout="position"
          transition={reduce ? { duration: 0 } : SPRING_UNFOLD}
          className="scroll-thin min-h-0 flex-1 overflow-y-auto border-t border-rule"
        >
          <article
            className="mx-auto max-w-[760px] px-8 pt-4 pb-[72px] data-[narrow=true]:px-4 data-[narrow=true]:pt-3"
            data-narrow={narrow}
          >
            <p className="m-0 text-[18px] leading-normal">{log?.description}</p>
            <p className="mt-1 mb-4 border-b border-rule pb-4 text-[12px] text-neutral-4">
              {log?.created_by.pref_label ?? ''}
              {isNil(log) ? '' : ` · updated ${dateOf(log.update_date)}`}
            </p>
            {props.page.kind === PageKind.Section ? (
              <p className="mt-0 mb-4 text-[12.5px] font-semibold text-primary-9">
                {props.page.title}
              </p>
            ) : null}
            {props.deleted ? (
              <p
                className="mt-0 mb-4 rounded-xl bg-warning-tint px-4 py-2.5 text-[13px] text-warning-ink"
                role="status"
              >
                This section was deleted. What it held stays shown here until you leave it.
              </p>
            ) : null}
            <EditorContent editor={editor} className="rl-editor rl-editor-read" />
          </article>
        </motion.div>
      </LayoutGroup>
      <LogDetailsDialog
        open={editingName}
        name={log?.name ?? ''}
        description={log?.description ?? ''}
        saving={update.isPending}
        onSave={(draft) =>
          isNil(log) ? Promise.resolve() : update.mutateAsync({ id: log.id, ...draft })
        }
        onClose={() => setEditingName(false)}
      />
      {confirmingDelete && isNotNil(log) ? (
        <DeleteLogDialog
          log={log}
          project={project}
          onDelete={() => remove.mutateAsync(log.id).then(() => navigate(pathOf(project), true))}
          onClose={() => setConfirmingDelete(false)}
        />
      ) : null}
    </section>
  );
}
