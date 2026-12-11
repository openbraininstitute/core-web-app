import { getEntityCoreContext } from '@/api/entitycore/utils';
import { logbookApi } from '@/api/logbook/utils';

import type { IWriter } from '@/api/logbook/types';
import type { WorkspaceContext } from '@/types/common';

export async function getPageAuthorship({
  pageId,
  context,
  clientIds,
  signal,
}: {
  pageId: string;
  context: WorkspaceContext;
  clientIds: ReadonlyArray<number>;
  signal?: AbortSignal;
}) {
  const api = await logbookApi();
  return api.get<{ readonly items: readonly IWriter[] }>(`/page/${pageId}/authorship`, {
    headers: getEntityCoreContext(context).headers,
    queryParams: { clients: clientIds.join(',') },
    signal,
  });
}

/** A page's text as one Yjs V1 update. Page routes need no project headers. */
export async function readPageDoc(pageId: string): Promise<Uint8Array> {
  const api = await logbookApi();
  const response = await api.get<Response>(
    `/page/${encodeURIComponent(pageId)}/doc`,
    {},
    { asRawResponse: true }
  );
  return new Uint8Array(await response.arrayBuffer());
}

/** Sends a Yjs V1 update to a page; the answer (200) means it is stored in Postgres. */
export async function sendPageDoc(pageId: string, update: Uint8Array): Promise<void> {
  const api = await logbookApi();
  await api.post<void>(`/page/${encodeURIComponent(pageId)}/doc`, {
    headers: { 'content-type': 'application/octet-stream' },
    body: update,
  });
}
