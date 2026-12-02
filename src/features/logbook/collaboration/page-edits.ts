import { isNil, isNotNil, uniqBy } from 'es-toolkit';

import { peerActor, UNKNOWN_ACTOR } from '@/features/logbook/collaboration/actors';

import type { IContributor } from '@/api/logbook/types';
import type { IActor, IPageEdit, IPageEditsSnapshot } from '@/features/logbook/types';

const EMPTY: IPageEditsSnapshot = { unseen: {}, toast: null };

/** The writers of an edit, named, without the reader's own typing. The reader's agents stay: their writing is news. */
export const editorsOf = (
  actorIds: readonly number[],
  contributors: readonly IContributor[],
  userId: string
): IActor[] =>
  uniqBy(
    actorIds.map((id) => {
      const writer = contributors.find((contributor) => contributor.actorId === id);
      return isNil(writer) ? UNKNOWN_ACTOR : peerActor(writer);
    }),
    (actor) => actor.key
  ).filter((actor) => actor.agent || actor.ownerId !== userId);

/**
 * The edits of the open log's other pages that the reader has not looked at yet.
 * An external store (read with useSyncExternalStore), one per open log.
 */
export class PageEdits {
  #state: IPageEditsSnapshot = EMPTY;
  #shown: string | null = null;
  readonly #latest = new Map<string, number>();
  readonly #listeners = new Set<() => void>();

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  readonly snapshot = (): IPageEditsSnapshot => this.#state;

  #set(next: IPageEditsSnapshot): void {
    this.#state = next;
    for (const listener of this.#listeners) listener();
  }

  /** Takes an edit of another page. A copy already taken, or an edit of the page on show, changes nothing. */
  receive(edit: IPageEdit, now = Date.now()): void {
    if ((this.#latest.get(edit.pageId) ?? 0) >= edit.at) return;
    this.#latest.set(edit.pageId, edit.at);
    if (edit.pageId === this.#shown) return;
    const marked = this.#state.unseen[edit.pageId];
    const writers = uniqBy([...(marked?.actors ?? []), ...edit.actors], (actor) => actor.key);
    if (isNotNil(marked) && writers.length === marked.actors.length) return;
    const unseen = { ...edit, actors: writers, receivedAt: marked?.receivedAt ?? now };
    const agentIsNew =
      writers.some((actor) => actor.agent) &&
      !(marked?.actors.some((actor) => actor.agent) ?? false);
    this.#set({
      unseen: { ...this.#state.unseen, [edit.pageId]: unseen },
      toast: agentIsNew ? { ...unseen, receivedAt: now } : this.#state.toast,
    });
  }

  /** The page now on show: its edits are seen. */
  show(pageId: string | null): void {
    this.#shown = pageId;
    if (isNil(pageId)) return;
    const { [pageId]: seen, ...unseen } = this.#state.unseen;
    const toast = this.#state.toast?.pageId === pageId ? null : this.#state.toast;
    if (isNil(seen) && toast === this.#state.toast) return;
    this.#set({ unseen, toast });
  }

  dismissToast(): void {
    if (this.#state.toast !== null) this.#set({ ...this.#state, toast: null });
  }

  clear(): void {
    this.#latest.clear();
    this.#shown = null;
    if (this.#state !== EMPTY) this.#set(EMPTY);
  }
}
