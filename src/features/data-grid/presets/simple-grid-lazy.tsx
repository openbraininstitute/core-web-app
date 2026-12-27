'use client';

import { preloadable } from '@/utils/preloadable';

import type { ReactElement } from 'react';
import type { ISimpleGridProps } from '@/features/data-grid/presets/simple-grid';

const lazySimpleGrid = preloadable(() =>
  import('@/features/data-grid/presets/simple-grid').then((m) => m.SimpleGrid)
);

export const SimpleGrid = lazySimpleGrid.Component as <Row>(
  props: ISimpleGridProps<Row>
) => ReactElement;

export const preloadSimpleGrid = lazySimpleGrid.preload;
