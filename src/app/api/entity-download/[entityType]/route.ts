import kebabCase from 'es-toolkit/compat/kebabCase';
import snakeCase from 'es-toolkit/compat/snakeCase';
import { type NextRequest, NextResponse } from 'next/server';
import z from 'zod';

import { auth } from '@/auth';
import { createDownloadStream } from '@/features/entity-download/download-stream';
import { TicketKind } from '@/features/entity-download/ticket-store';
import { getDownloadStreamHeaders } from '@/features/entity-download/utils';

import type { TEntityTypeDict } from '@/api/entitycore/types';

const downloadRequestSchema = z.object({
  virtualLabId: z.string().uuid().optional().nullable(),
  projectId: z.string().uuid().optional().nullable(),
  entityIds: z.string().uuid().array().max(100),
});

/**
 * Handles POST requests for downloading entities as a compressed tar.gz file
 *
 * @param request - The incoming Next.js request
 * @param params - Route parameters containing the entity type
 * @returns A NextResponse with a downloadable tar.gz stream of entities
 *
 * Expected JSON body:
 * {
 *   virtualLabId?: string | null,  // Optional UUID of virtual lab context
 *   projectId?: string | null,     // Optional UUID of project context
 *   entityIds: string[]            // Array of entity UUIDs to download (max 100)
 * }
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ entityType: string }> }
) {
  const { entityType: entityTypeRaw } = await params;
  const entityType = snakeCase(entityTypeRaw) as TEntityTypeDict;

  const session = await auth();
  if (!session) {
    return new Response('Unauthorized', {
      status: 401,
      statusText: 'The supplied authentication is not authorized for this action',
    });
  }

  const reqDataRaw = await request.json();
  const reqData = downloadRequestSchema.parse(reqDataRaw);

  const downloadStream = await createDownloadStream(
    {
      kind: TicketKind.EntityBatch,
      entityType,
      ...reqData,
    },
    request.signal
  );

  return new NextResponse(downloadStream, {
    headers: getDownloadStreamHeaders({
      filename: `${kebabCase(entityType)}.tar.gz`,
    }),
  });
}
