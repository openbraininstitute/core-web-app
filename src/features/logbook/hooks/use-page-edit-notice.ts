import { useQueryClient } from '@tanstack/react-query';
import { isNil } from 'es-toolkit';
import { useRef } from 'react';

import { contributorsQuery } from '@/features/logbook/api/contributors';
import { editorsOf } from '@/features/logbook/collaboration/page-edits';
import { useLogRail } from '@/features/logbook/log/context';

import type { IContributor } from '@/api/logbook/types';
import type { IEditedNotice } from '@/features/logbook/types';
import type { WorkspaceContext } from '@/types/common';

/** Hands an `edited` notice to the log's PageEdits with its writers named from the contributors cache. A writer not listed yet costs one read. */
export function usePageEditNotice(logId: string, project: WorkspaceContext, userId: string) {
  const queries = useQueryClient();
  const edits = useLogRail()?.edits;
  const asked = useRef(new Set<number>());
  return async (notice: IEditedNotice): Promise<void> => {
    if (isNil(edits)) return;
    const query = contributorsQuery(project, logId);
    const cached: readonly IContributor[] = queries.getQueryData(query.queryKey) ?? [];
    const unknown = notice.actorIds.filter(
      (id) => !cached.some((c) => c.actorId === id) && !asked.current.has(id)
    );
    for (const id of unknown) asked.current.add(id);
    const contributors =
      unknown.length === 0
        ? cached
        : await queries.fetchQuery({ ...query, staleTime: 0 }).catch(() => cached);
    const actors = editorsOf(notice.actorIds, contributors, userId);
    if (actors.length > 0) edits.receive({ pageId: notice.pageId, at: notice.at, actors });
  };
}
