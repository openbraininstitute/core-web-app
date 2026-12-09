import { act, renderHook } from '@testing-library/react';
import { EditorState } from '@tiptap/pm/state';
import { afterEach, expect, test, vi } from 'vitest';

import { schema } from '@/__tests__/logbook/blocks/markdown';
import { UPLOAD_FAILED_SHOW_MS } from '@/features/logbook/constants';
import {
  blockRange,
  clearFailedUpload,
  insertedBlockId,
  markUploadFailed,
  uploadFiles,
  useUpload,
} from '@/features/logbook/log/uploads';

import type { Node as PmNode } from '@tiptap/pm/model';
import type { Editor } from '@tiptap/react';

const PATH = 'rate.426bb8ddb825.png';
const figure = (id: string) => ({ type: 'figure', attrs: { id, src: PATH, alt: 'rate' } });
const paragraph = (id: string, text: string) => ({
  type: 'paragraph',
  attrs: { id },
  content: [{ type: 'text', text }],
});
const page = schema.nodeFromJSON({
  type: 'doc',
  content: [figure('old'), paragraph('p1', 'between'), figure('new')],
});

test('the block an upload inserted is found by the id it got, the same file elsewhere is not', () => {
  const oldSize = page.child(0).nodeSize;
  const at = oldSize + page.child(1).nodeSize;
  expect(insertedBlockId(page, at, PATH)).toBe('new');
  expect(blockRange(page, 'new')).toEqual({ from: at, to: at + page.child(2).nodeSize });
  expect(blockRange(page, 'old')).toEqual({ from: 0, to: oldSize });
});

test('when the block at the position is not the upload, or is gone, nothing is to be removed', () => {
  expect(insertedBlockId(page, page.child(0).nodeSize, PATH)).toBeNull();
  expect(insertedBlockId(page, 0, 'other.png')).toBeNull();
  expect(blockRange(page, 'gone')).toBeNull();
});

/** Enough of a tiptap editor for the cleanup: a state, a dispatch, and the destroy event. */
function fakeEditor(doc: PmNode) {
  let state = EditorState.create({ doc });
  const listeners = new Set<() => void>();
  const editor = {
    isDestroyed: false,
    get state() {
      return state;
    },
    view: {
      dispatch: (tr: EditorState['tr']) => {
        state = state.apply(tr);
      },
    },
    on: (_event: string, listener: () => void) => listeners.add(listener),
    off: (_event: string, listener: () => void) => listeners.delete(listener),
    destroy: () => {
      for (const listener of [...listeners]) listener();
      editor.isDestroyed = true;
    },
  };
  return editor as unknown as Editor & { destroy: () => void };
}

afterEach(() => vi.useRealTimers());

test('a failed upload keeps its block and red ring for a moment, then removes both', () => {
  vi.useFakeTimers();
  const editor = fakeEditor(page);
  const { result } = renderHook(() => useUpload(PATH));
  act(() => clearFailedUpload(editor, PATH, 'new', markUploadFailed(PATH, 40)));

  act(() => vi.advanceTimersByTime(UPLOAD_FAILED_SHOW_MS - 1));
  expect(editor.state.doc.childCount).toBe(3);
  expect(result.current).toEqual({ percent: 40, failed: true });

  act(() => vi.advanceTimersByTime(1));
  expect(editor.state.doc.childCount).toBe(2);
  expect(result.current).toBeNull();
});

test('the cleanup of an earlier failed attempt leaves a later attempt of the same file alone', () => {
  vi.useFakeTimers();
  const editor = fakeEditor(page);
  const { result } = renderHook(() => useUpload(PATH));
  act(() => clearFailedUpload(editor, PATH, 'old', markUploadFailed(PATH, 10)));
  vi.advanceTimersByTime(UPLOAD_FAILED_SHOW_MS / 2);
  act(() => clearFailedUpload(editor, PATH, 'new', markUploadFailed(PATH, 20)));

  act(() => vi.advanceTimersByTime(UPLOAD_FAILED_SHOW_MS / 2));
  expect(blockRange(editor.state.doc, 'old')).toBeNull();
  expect(result.current).toEqual({ percent: 20, failed: true });

  act(() => vi.advanceTimersByTime(UPLOAD_FAILED_SHOW_MS / 2));
  expect(blockRange(editor.state.doc, 'new')).toBeNull();
  expect(result.current).toBeNull();
});

test('a page closed while its failed upload still shows removes the block at once', () => {
  vi.useFakeTimers();
  const editor = fakeEditor(page);
  const { result } = renderHook(() => useUpload(PATH));
  act(() => clearFailedUpload(editor, PATH, 'new', markUploadFailed(PATH, 40)));

  act(() => editor.destroy());
  expect(blockRange(page, 'new')).not.toBeNull();
  expect(blockRange(editor.state.doc, 'new')).toBeNull();
  expect(result.current).toBeNull();
  expect(() => vi.advanceTimersByTime(UPLOAD_FAILED_SHOW_MS)).not.toThrow();
});

test('every picked file is handled, also when the file input is reset while they upload', async () => {
  const live = ['a.bin', 'b.bin'].map((name) => ({ name, size: Number.MAX_SAFE_INTEGER }));
  const list = {
    *[Symbol.iterator]() {
      for (let i = 0; i < live.length; i += 1) yield live[i];
    },
  } as unknown as FileList;
  const notify = vi.fn();
  const done = uploadFiles({ notify } as never, list);
  live.length = 0;
  await done;
  expect(notify.mock.calls.map(([notice]) => notice.title)).toEqual([
    'a.bin is too large',
    'b.bin is too large',
  ]);
});
