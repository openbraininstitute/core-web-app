'use client';

import { lazy } from 'react';

export const CircuitGridBody = lazy(() =>
  import('@/features/data-grid/host/circuit-grid-body').then((m) => ({
    default: m.CircuitGridBody,
  }))
);
