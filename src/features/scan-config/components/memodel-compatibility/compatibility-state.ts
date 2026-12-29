import { messages } from '@/i18n/en/me-model';

import type { CompatibilityCheckResponse } from '@/api/small-scale-simulator/single-neuron/compatibility';
import type { ApiResponse } from '@/types/small-scale-simulator/common';

export const CompatibilityKind = {
  Idle: 'idle',
  Checking: 'checking',
  Compatible: 'compatible',
  Incompatible: 'incompatible',
  CheckFailed: 'check_failed',
} as const;

export type CompatibilityState =
  | { kind: typeof CompatibilityKind.Idle }
  | { kind: typeof CompatibilityKind.Checking }
  | { kind: typeof CompatibilityKind.Compatible }
  | {
      kind: typeof CompatibilityKind.Incompatible | typeof CompatibilityKind.CheckFailed;
      detail?: string;
    };

type CompatibilityQuery = {
  isFetching: boolean;
  isError: boolean;
  data?: ApiResponse<CompatibilityCheckResponse>;
};

// the simulator's check passes these, but they cannot be built with any morphology yet
const UNBUILDABLE_EMODEL_NAMES = new Set([
  'EM__CBXgr_GrC_cNAC',
  'EM__CBXmo_StC_cNAC',
  'EM__CBXpu_PuC_cNAC',
  'EM__CBXgr_GoC_cAC',
  'EM__MOBmi_MC_cNAC',
  'EM__MOBgr_sGC_dNAC',
]);

export function deriveCompatibilityState(
  selectionComplete: boolean,
  { isFetching, isError, data }: CompatibilityQuery,
  emodelName?: string
): CompatibilityState {
  if (!selectionComplete) return { kind: CompatibilityKind.Idle };
  if (emodelName && UNBUILDABLE_EMODEL_NAMES.has(emodelName)) {
    return { kind: CompatibilityKind.Incompatible, detail: messages.UnbuildableEModel };
  }
  if (isFetching) return { kind: CompatibilityKind.Checking };
  if (isError) return { kind: CompatibilityKind.CheckFailed };

  const result = data?.data;
  if (!result) return { kind: CompatibilityKind.Idle };

  // Older simulators don't return `status`.
  const status =
    result.status ??
    (result.compatible ? CompatibilityKind.Compatible : CompatibilityKind.Incompatible);
  if (status === CompatibilityKind.Compatible) return { kind: CompatibilityKind.Compatible };

  return { kind: status, detail: result.details ?? result.error ?? undefined };
}
