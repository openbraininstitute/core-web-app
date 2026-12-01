import { omit } from 'es-toolkit';
import { match, P } from 'ts-pattern';

import { getEntityCoreContext } from '@/api/entitycore/utils';
import { JSON_BODY, logbookApi } from '@/api/logbook/utils';

import type {
  IActivityPage,
  IResearch,
  IResearchContributors,
  IUploadAnswer,
  IUploadRequest,
  IUploadTarget,
} from '@/api/logbook/types';
import type { WorkspaceContext } from '@/types/common';

export async function getResearch({
  id,
  context,
  signal,
}: {
  id: string;
  context: WorkspaceContext;
  signal?: AbortSignal;
}) {
  const api = await logbookApi();
  return api.get<IResearch>(`/research/${id}`, {
    headers: getEntityCoreContext(context).headers,
    signal,
  });
}

/**
 * Deletes a research log everywhere: the server deletes the EntityCore record (as this person),
 * then its own pages, text and history. Safe to send again after a failure.
 */
export async function deleteResearch({ id, context }: { id: string; context: WorkspaceContext }) {
  const api = await logbookApi();
  return api.delete<void>(`/research/${id}`, { headers: getEntityCoreContext(context).headers });
}

/** One page of a log's saved activity, newest first, up to `until`; `after` is the cursor. */
export async function getResearchActivity({
  id,
  context,
  until,
  after,
  signal,
}: {
  id: string;
  context: WorkspaceContext;
  until: string;
  after: string | null;
  signal?: AbortSignal;
}) {
  const api = await logbookApi();
  return api.get<IActivityPage>(`/research/${id}/activity`, {
    headers: getEntityCoreContext(context).headers,
    queryParams: { until, after },
    signal,
  });
}

/** Who wrote in each log; the server answers only logs anchored in this project. */
export async function getResearchContributors({
  ids,
  context,
  signal,
}: {
  ids: ReadonlyArray<string>;
  context: WorkspaceContext;
  signal?: AbortSignal;
}) {
  const api = await logbookApi();
  return api.get<IResearchContributors>('/research/contribution', {
    headers: getEntityCoreContext(context).headers,
    queryParams: { ids: ids.join(',') },
    signal,
  });
}

/**
 * Asks the server to save one file in the log: it finds or makes the log's files folder and signs
 * a PUT for these bytes under their saved name.
 */
export async function createResearchUpload({
  id,
  context,
  file,
}: {
  id: string;
  context: WorkspaceContext;
  file: IUploadRequest;
}) {
  const api = await logbookApi();
  return api.post<IUploadAnswer>(`/research/${id}/upload`, {
    headers: { ...JSON_BODY, ...getEntityCoreContext(context).headers },
    body: file,
  });
}

/** The browser forbids setting Content-Length and adds it itself. */
export const putHeadersOf = (
  signed: Readonly<Record<string, string>>
): Readonly<Record<string, string>> => omit(signed, ['Content-Length']);

const PRECONDITION_FAILED = 412;

/**
 * PUTs a file's bytes to its signed address; a 412 means the same bytes are saved already.
 * XMLHttpRequest, not fetch: only it reports upload progress. `onProgress` gets 0 to 1.
 */
export function putResearchUpload({
  target,
  file,
  onProgress,
}: {
  target: IUploadTarget;
  file: File;
  onProgress?: (sent: number) => void;
}): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('PUT', target.url);
    for (const [name, value] of Object.entries(putHeadersOf(target.headers)))
      request.setRequestHeader(name, value);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) onProgress?.(event.loaded / event.total);
    };
    request.onload = () =>
      match(request.status)
        .with(PRECONDITION_FAILED, P.number.between(200, 299), () => resolve())
        .otherwise((status) => reject(new Error(`Uploading ${file.name} failed (HTTP ${status})`)));
    request.onerror = () =>
      reject(new Error(`Uploading ${file.name} failed: the connection dropped`));
    request.onabort = () => reject(new Error(`Uploading ${file.name} was stopped`));
    request.send(file);
  });
}
