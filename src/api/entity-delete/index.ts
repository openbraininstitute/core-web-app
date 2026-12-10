import type { TDeletePlanInput, TDeletePlanResult } from '@/features/entity-delete/types';

/** What deleting the entity would take, and whether it is allowed; throws the route's message. */
export async function getDeletePlan(
  input: TDeletePlanInput,
  signal?: AbortSignal
): Promise<TDeletePlanResult> {
  const query = new URLSearchParams(input);
  const response = await fetch(`/api/entity-delete/plan?${query.toString()}`, {
    headers: { accept: 'application/json' },
    signal,
  });

  if (response.ok) return response.json();

  const failure = await response.json().catch(() => null);
  const reason = typeof failure?.error === 'string' ? failure.error : '';
  throw new Error(reason || `Could not check what would be deleted (error ${response.status}).`);
}
