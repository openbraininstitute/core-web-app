/**
 * @file The table of the circuits list, loaded only when you open that list.
 *
 * A circuit can hold smaller circuits, so its list can show them as a tree. No other list needs
 * that code, so no other list downloads it.
 *
 * @example
 * // in the description of the circuits list
 * const plugin = { Body: CircuitGridBody };
 */

'use client';

import { lazy } from 'react';

/** `CircuitGridBody` in a file of its own: only the circuit listing loads it. */
export const CircuitGridBody = lazy(() =>
  import('@/features/data-grid/host/circuit-grid-body').then((m) => ({
    default: m.CircuitGridBody,
  }))
);
