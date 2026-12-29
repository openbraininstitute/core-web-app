'use client';

import { type ComponentType, useEffect, useState } from 'react';

import { VisualizationLoadingIndicator } from '@/features/scan-config/components/shared/visualization-loading-indicator';

import { loadCircuitCells } from './load-circuit-cells';

import type { CircuitCellsProps } from './circuit-cells';

/** `CircuitCells`, fetched with three.js on the client alone, the spinner on show until it is in. */
export function LazyCircuitCells(props: CircuitCellsProps) {
  const [Cells, setCells] = useState<ComponentType<CircuitCellsProps> | null>(null);

  useEffect(() => {
    loadCircuitCells().then(
      (loaded) => setCells(() => loaded),
      (error: unknown) =>
        setCells(() => {
          throw error;
        })
    );
  }, []);

  return Cells ? <Cells {...props} /> : <VisualizationLoadingIndicator />;
}
