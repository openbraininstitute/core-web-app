'use server';

import { auth } from '@/auth';

import { executeDeletePlan } from './server';
import { DeleteFailure, DeleteInputSchema, type TDeleteInput, type TDeleteResult } from './types';

/** Deletes an entity and what was made with it, after working the set out again on the server. */
export async function deleteEntityWithOutputs(input: TDeleteInput): Promise<TDeleteResult> {
  const parsed = DeleteInputSchema.safeParse(input);
  const session = await auth();
  if (!parsed.success || !session) return { ok: false, reason: DeleteFailure.NotDeletable };
  return executeDeletePlan(parsed.data);
}
