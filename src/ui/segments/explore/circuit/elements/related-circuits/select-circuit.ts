import { makeSelectEntityClickEvent } from '@/ui/segments/mini-detail-view/event';

import type { CircuitCellClick } from '@/ui/segments/explore/circuit/elements/circuit-recursive-grid';

/** Opens the clicked related circuit in the mini detail view beside the tabs. */
export const selectRelatedCircuit: CircuitCellClick = (_basePath, record) =>
  makeSelectEntityClickEvent({ display: true, data: record });
