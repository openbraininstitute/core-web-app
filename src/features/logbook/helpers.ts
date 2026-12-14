import { isNil } from 'es-toolkit';
import { useEffect, useState } from 'react';
import { match, P } from 'ts-pattern';

import {
  CLOCK_MS,
  DAY_MS,
  HOUR_MS,
  MINUTE_MS,
  STORAGE_VERSION,
} from '@/features/logbook/constants';
import { FocusAxis } from '@/features/logbook/types';

import type { IMoveFocus } from '@/features/logbook/types';

export const clip = (text: string, length: number): string => {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length <= length ? flat : `${flat.slice(0, length - 1)}…`;
};

const dayFormat = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const dayTimeFormat = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });

export const dateOf = (iso: string): string => dayFormat.format(new Date(iso));
export const savedOf = (iso: string): string => dayTimeFormat.format(new Date(iso));
export const timeOf = (at: number): string => timeFormat.format(at);

export function liveAgoOf(at: number, now: number): string {
  const seconds = Math.max(0, Math.round((now - at) / 1000));
  const minutes = Math.round(seconds / 60);
  return match(seconds)
    .with(P.number.lt(10), () => 'just now')
    .with(P.number.lt(60), () => `${seconds}s ago`)
    .when(
      () => minutes < 60,
      () => `${minutes} min ago`
    )
    .otherwise(() => `${Math.round(minutes / 60)} h ago`);
}

export const storageKeyOf = (slice: string, key: string): string =>
  `logbook:${STORAGE_VERSION}:${slice}:${key}`;

/** Roving focus (WAI-ARIA): arrows along `axis` wrap, Home and End jump; null for other keys. */
export function moveFocus({ items, from, key, axis }: IMoveFocus): HTMLElement | null {
  const at = items.indexOf(from);
  const [next, previous] =
    axis === FocusAxis.Row ? ['ArrowRight', 'ArrowLeft'] : ['ArrowDown', 'ArrowUp'];
  const to = match(key)
    .with(next, () => (at + 1) % items.length)
    .with(previous, () => (at - 1 + items.length) % items.length)
    .with('Home', () => 0)
    .with('End', () => items.length - 1)
    .otherwise(() => null);
  const target = at < 0 || isNil(to) ? null : (items[to] ?? null);
  target?.focus();
  return target;
}

export class Latest<T> {
  #value: T;
  constructor(value: T) {
    this.#value = value;
  }
  get = (): T => this.#value;
  set = (value: T): void => {
    this.#value = value;
  };
}

export function useNow(intervalMs = CLOCK_MS, running = true): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs, running]);
  return now;
}
