import { WebSocketStatus } from '@hocuspocus/provider';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { coolWhenAcked, pauseWhenAway } from '@/features/logbook/collaboration/idle';
import { RECHECK_MS } from '@/features/logbook/constants';

import type { IPausableSocket, TWindowEvent } from '@/features/logbook/types';

const MINUTE = 60_000;

class FakePage {
  visibilityState: DocumentVisibilityState = 'visible';
  focused = true;
  #listeners = new Set<() => void>();
  hasFocus(): boolean {
    return this.focused;
  }
  addEventListener(_type: 'visibilitychange', listener: () => void): void {
    this.#listeners.add(listener);
  }
  removeEventListener(_type: 'visibilitychange', listener: () => void): void {
    this.#listeners.delete(listener);
  }
  show(state: DocumentVisibilityState): void {
    this.visibilityState = state;
    for (const listener of this.#listeners) listener();
  }
  get listeners(): number {
    return this.#listeners.size;
  }
}

class FakeView {
  #listeners = new Map<string, Set<() => void>>();
  constructor(readonly page: FakePage) {}
  addEventListener(type: TWindowEvent, listener: () => void): void {
    this.#listeners.set(type, (this.#listeners.get(type) ?? new Set()).add(listener));
  }
  removeEventListener(type: TWindowEvent, listener: () => void): void {
    this.#listeners.get(type)?.delete(listener);
  }
  fire(type: TWindowEvent): void {
    if (type === 'focus' || type === 'blur') this.page.focused = type === 'focus';
    for (const listener of this.#listeners.get(type) ?? []) listener();
  }
  get listeners(): number {
    return [...this.#listeners.values()].reduce((sum, set) => sum + set.size, 0);
  }
}

class FakeSocket implements IPausableSocket {
  status: WebSocketStatus = WebSocketStatus.Connected;
  calls: string[] = [];
  connect(): Promise<void> {
    this.calls.push('connect');
    this.status = WebSocketStatus.Connected;
    return Promise.resolve();
  }
  disconnect(): void {
    this.calls.push('disconnect');
    this.status = WebSocketStatus.Disconnected;
  }
}

let page: FakePage;
let view: FakeView;
let socket: FakeSocket;
let unsent = false;
beforeEach(() => {
  vi.useFakeTimers();
  page = new FakePage();
  view = new FakeView(page);
  socket = new FakeSocket();
  unsent = false;
});
afterEach(() => vi.useRealTimers());

const away = (waits: { hiddenMs?: number; blurMs?: number } = {}) =>
  pauseWhenAway({
    socket,
    unsent: () => unsent,
    hiddenMs: waits.hiddenMs ?? MINUTE,
    blurMs: waits.blurMs ?? 10 * MINUTE,
    page,
    view,
  });

test('a hidden tab lets go of its socket after the pause, and takes it again when shown', () => {
  away();
  page.show('hidden');
  vi.advanceTimersByTime(MINUTE - 1);
  expect(socket.calls).toEqual([]);
  vi.advanceTimersByTime(1);
  expect(socket.calls).toEqual(['disconnect']);
  page.show('visible');
  expect(socket.calls).toEqual(['disconnect', 'connect']);
});

test('shown again before the pause: the socket is never touched', () => {
  away();
  page.show('hidden');
  vi.advanceTimersByTime(MINUTE / 2);
  page.show('visible');
  vi.advanceTimersByTime(60 * MINUTE);
  expect(socket.calls).toEqual([]);
});

test('a shown, focused window is never paused, however long nobody types', () => {
  away();
  vi.advanceTimersByTime(60 * MINUTE);
  expect(socket.calls).toEqual([]);
});

test('another app in front lets go after the blur pause, and focus takes it again', () => {
  away();
  view.fire('blur');
  vi.advanceTimersByTime(10 * MINUTE - 1);
  expect(socket.calls).toEqual([]);
  vi.advanceTimersByTime(1);
  expect(socket.calls).toEqual(['disconnect']);
  view.fire('focus');
  expect(socket.calls).toEqual(['disconnect', 'connect']);
});

test('back in front before the blur pause: the socket is never touched', () => {
  away();
  view.fire('blur');
  vi.advanceTimersByTime(9 * MINUTE);
  view.fire('focus');
  vi.advanceTimersByTime(60 * MINUTE);
  expect(socket.calls).toEqual([]);
});

test('a blurred window then hidden counts the shorter hidden pause from then', () => {
  away();
  view.fire('blur');
  vi.advanceTimersByTime(5 * MINUTE);
  page.show('hidden');
  vi.advanceTimersByTime(MINUTE);
  expect(socket.calls).toEqual(['disconnect']);
});

test('shown again behind another app: stays paused until the window has focus', () => {
  away();
  view.fire('blur');
  page.show('hidden');
  vi.advanceTimersByTime(MINUTE);
  page.show('visible');
  vi.advanceTimersByTime(60 * MINUTE);
  expect(socket.calls).toEqual(['disconnect']);
  view.fire('focus');
  expect(socket.calls).toEqual(['disconnect', 'connect']);
  view.fire('blur');
  vi.advanceTimersByTime(10 * MINUTE);
  expect(socket.calls).toEqual(['disconnect', 'connect', 'disconnect']);
});

test('a key or a click in a focused page takes the socket again, even with no focus event', () => {
  away();
  page.show('hidden');
  vi.advanceTimersByTime(MINUTE);
  page.focused = false;
  page.show('visible');
  view.fire('keydown');
  expect(socket.calls).toEqual(['disconnect']);
  page.focused = true;
  view.fire('pointerdown');
  expect(socket.calls).toEqual(['disconnect', 'connect']);
  view.fire('keydown');
  expect(socket.calls).toEqual(['disconnect', 'connect']);
});

test('focus inside an iframe of the page blurs the window but keeps the socket', () => {
  away();
  view.fire('blur');
  page.focused = true;
  vi.advanceTimersByTime(60 * MINUTE);
  expect(socket.calls).toEqual([]);
});

test('unacknowledged changes hold the pause until the server has them', () => {
  unsent = true;
  away();
  page.show('hidden');
  vi.advanceTimersByTime(MINUTE + RECHECK_MS);
  expect(socket.calls).toEqual([]);
  unsent = false;
  vi.advanceTimersByTime(RECHECK_MS);
  expect(socket.calls).toEqual(['disconnect']);
});

test('a tab opened in the background counts from the start; 0 turns a wait off; stop cancels', () => {
  page.visibilityState = 'hidden';
  const stop = away();
  stop();
  vi.advanceTimersByTime(10 * MINUTE);
  expect(socket.calls).toEqual([]);
  expect(page.listeners + view.listeners).toBe(0);
  away({ hiddenMs: 0, blurMs: 0 });
  expect(page.listeners + view.listeners).toBe(0);
  away({ hiddenMs: 0 });
  vi.advanceTimersByTime(60 * MINUTE);
  expect(socket.calls).toEqual([]);
  away();
  vi.advanceTimersByTime(MINUTE);
  expect(socket.calls).toEqual(['disconnect']);
});

test('a page left lets go after its keep time, once', () => {
  const cool = vi.fn();
  coolWhenAcked(() => unsent, MINUTE, cool);
  vi.advanceTimersByTime(MINUTE - 1);
  expect(cool).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(cool).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(10 * MINUTE);
  expect(cool).toHaveBeenCalledTimes(1);
});

test('a page left with unacknowledged changes is held until the server has them', () => {
  const cool = vi.fn();
  unsent = true;
  coolWhenAcked(() => unsent, 0, cool);
  vi.advanceTimersByTime(RECHECK_MS);
  expect(cool).not.toHaveBeenCalled();
  unsent = false;
  vi.advanceTimersByTime(RECHECK_MS);
  expect(cool).toHaveBeenCalledTimes(1);
});

test('a page shown again before its keep time is not let go', () => {
  const cool = vi.fn();
  const stop = coolWhenAcked(() => unsent, MINUTE, cool);
  vi.advanceTimersByTime(MINUTE / 2);
  stop();
  vi.advanceTimersByTime(10 * MINUTE);
  expect(cool).not.toHaveBeenCalled();
});
