import { isNil, isNotNil } from 'es-toolkit';
import { useSyncExternalStore } from 'react';

import { config } from '@/config';
import {
  isTooLarge,
  logFilesQuery,
  planFile,
  uploadLogFile,
} from '@/features/logbook/api/log-files';
import { UPLOAD_FAILED_SHOW_MS } from '@/features/logbook/constants';
import { insertAfterBlock } from '@/features/logbook/editor/insert';
import { reasonOf } from '@/features/logbook/log/notice';
import { IMAGE } from '@/features/logbook/shared/files';
import { NoticeKind } from '@/features/logbook/types';

import type { Node as PmNode } from '@tiptap/pm/model';
import type { Editor } from '@tiptap/react';
import type { IUploadProgress, IUploadTarget } from '@/features/logbook/types';

const uploads = new Map<string, IUploadProgress>();
const listeners = new Set<() => void>();
const changed = (): void => {
  for (const listener of listeners) listener();
};
const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// Whole percents only: at most 100 store changes per file, and only the block whose
// snapshot changed renders again.
function setUpload(path: string, next: IUploadProgress): void {
  const now = uploads.get(path);
  if (now?.percent === next.percent && now.failed === next.failed) return;
  uploads.set(path, next);
  changed();
}

function clearUpload(path: string): void {
  if (uploads.delete(path)) changed();
}

/** The upload of this saved path, or null when none is running. */
export const useUpload = (path: string): IUploadProgress | null =>
  useSyncExternalStore(subscribe, () => uploads.get(path) ?? null);

const pointsAt = (node: PmNode, path: string): boolean =>
  node.attrs['src'] === path || node.attrs['path'] === path;

export function insertedBlockId(doc: PmNode, pos: number, path: string): string | null {
  const node = doc.nodeAt(pos);
  const id: unknown = node?.attrs['id'];
  return isNotNil(node) && pointsAt(node, path) && typeof id === 'string' ? id : null;
}

export function blockRange(doc: PmNode, id: string): { from: number; to: number } | null {
  let found: { from: number; to: number } | null = null;
  doc.forEach((node, offset) => {
    if (isNil(found) && node.attrs['id'] === id)
      found = { from: offset, to: offset + node.nodeSize };
  });
  return found;
}

function removeBlock(editor: Editor, id: string): void {
  if (editor.isDestroyed) return;
  const range = blockRange(editor.state.doc, id);
  if (isNil(range)) return;
  editor.view.dispatch(editor.state.tr.delete(range.from, range.to));
}

async function uploadIntoPage(target: IUploadTarget, file: File): Promise<void> {
  const { editor, logId, project, client, notify } = target;
  if (isTooLarge(file.size)) {
    notify({
      kind: NoticeKind.Warning,
      title: `${file.name} is too large`,
      description: `Files can be up to ${config.LOGBOOK_UPLOAD_MAX_MB} MB.`,
    });
    return;
  }
  let planned;
  try {
    planned = await planFile(file);
  } catch (error) {
    notify({
      kind: NoticeKind.Error,
      title: `${file.name} can't be read`,
      description: reasonOf(error),
    });
    return;
  }
  const { path } = planned;
  const stem = file.name.replace(/\.[^.]+$/, '');
  setUpload(path, { percent: 0, failed: false });
  const at = insertAfterBlock(
    editor,
    IMAGE.test(file.name)
      ? { type: 'figure', attrs: { src: path, alt: stem } }
      : { type: 'file', attrs: { name: file.name, path } }
  );
  const inserted = insertedBlockId(editor.state.doc, at, path);
  try {
    await uploadLogFile({
      logId,
      project,
      file,
      planned,
      onProgress: (sent) => setUpload(path, { percent: Math.floor(sent * 100), failed: false }),
    });
    setUpload(path, { percent: 100, failed: false });
    await client.invalidateQueries({ queryKey: logFilesQuery(logId, project).queryKey });
    clearUpload(path);
    notify({ kind: NoticeKind.Success, title: 'File uploaded', description: file.name });
  } catch (error) {
    setUpload(path, { percent: uploads.get(path)?.percent ?? 0, failed: true });
    notify({
      kind: NoticeKind.Error,
      title: `${file.name} was not uploaded`,
      description: reasonOf(error),
    });
    setTimeout(() => {
      if (isNotNil(inserted)) removeBlock(editor, inserted);
      clearUpload(path);
    }, UPLOAD_FAILED_SHOW_MS);
  }
}

export async function uploadFiles(target: IUploadTarget, files: FileList | null): Promise<void> {
  if (isNil(files)) return;
  for (const file of files) await uploadIntoPage(target, file);
}
