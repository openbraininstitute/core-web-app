'use server';

import { captureException } from '@sentry/nextjs';

import { auth } from '@/auth';

import { executeDeletePlan } from './server';
import { DeleteFailure, DeleteInputSchema, type TDeleteInput, type TDeleteResult } from './types';

/** Deletes an entity and what was made with it, after working the set out again on the server. */
export async function deleteEntityWithOutputs(input: TDeleteInput): Promise<TDeleteResult> {
  const session = await auth();
  if (!session) return { ok: false, reason: DeleteFailure.SignedOut };
  const parsed = DeleteInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, reason: DeleteFailure.NotDeletable };
  try {
    return await executeDeletePlan(parsed.data);
  } catch (error) {
    captureException(error, { tags: { section: 'data', feature: 'entity-delete' } });
    return { ok: false, reason: DeleteFailure.CheckFailed };
  }
}
