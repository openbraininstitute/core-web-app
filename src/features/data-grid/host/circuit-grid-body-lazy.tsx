'use client';

import { lazy } from 'react';

/** `CircuitGridBody` in a file of its own: only the circuit listing loads it. */
export const CircuitGridBody = lazy(() =>
  import('@/features/data-grid/host/circuit-grid-body').then((m) => ({
    default: m.CircuitGridBody,
  }))
);
