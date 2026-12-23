import { useQueryClient } from '@tanstack/react-query';
import { isNil } from 'es-toolkit';
import { useRef } from 'react';

import { contributorsQuery } from '@/features/logbook/api/contributors';
import { editorsOf } from '@/features/logbook/collaboration/page-edits';
import { useLogRail } from '@/features/logbook/log/context';

import type { IContributor } from '@/api/logbook/types';
import type { IEditedNotice } from '@/features/logbook/types';
import type { WorkspaceContext } from '@/types/common';

/**
 * Hands an `edited` notice to the log's PageEdits with its writers named from the contributors cache.
 * New writers cost one read at a time: every notice that comes while it runs waits for it, since PageEdits drops one older
 * than the last it took. A failed read is tried again.
 */
export function usePageEditNotice(logId: string, project: WorkspaceContext, userId: string) {
  const queries = useQueryClient();
  const edits = useLogRail()?.edits;
  const asked = useRef(new Set<number>());
  const loading = useRef<Promise<unknown> | null>(null);
  return async (notice: IEditedNotice): Promise<void> => {
    if (isNil(edits)) return;
    const query = contributorsQuery(project, logId);
    const listed = (): readonly IContributor[] => queries.getQueryData(query.queryKey) ?? [];
    const unknown = notice.actorIds.filter((id) => !listed().some((c) => c.actorId === id));
    const fresh = unknown.filter((id) => !asked.current.has(id));
    if (fresh.length > 0 && isNil(loading.current)) {
      for (const id of fresh) asked.current.add(id);
      loading.current = queries
        .fetchQuery({ ...query, staleTime: 0 })
        .catch(() => {
          for (const id of fresh) asked.current.delete(id);
        })
        .finally(() => {
          loading.current = null;
        });
    }
    await loading.current;
    const actors = editorsOf(notice.actorIds, listed(), userId);
    if (actors.length > 0) edits.receive({ pageId: notice.pageId, at: notice.at, actors });
  };
}
