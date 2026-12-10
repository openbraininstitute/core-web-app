import { captureException } from '@sentry/nextjs';
import { type NextRequest, NextResponse } from 'next/server';

import { auth } from '@/auth';
import { resolveDeletePlan } from '@/features/entity-delete/server';
import { DeletePlanInputSchema } from '@/features/entity-delete/types';

export async function GET(request: NextRequest) {
  const session = await auth();

  if (!session) {
    return new Response('Unauthorized', {
      status: 401,
      statusText: 'The supplied authentication is not authorized for this action',
    });
  }

  const parsed = DeletePlanInputSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
  }

  try {
    return NextResponse.json(await resolveDeletePlan(parsed.data));
  } catch (error) {
    captureException(error, {
      tags: { section: 'data', feature: 'entity-delete' },
      extra: { input: parsed.data },
    });
    return NextResponse.json({ error: 'Could not check what would be deleted' }, { status: 500 });
  }
}
