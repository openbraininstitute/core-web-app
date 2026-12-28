import { type NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { buildAssetDownloadRequest } from '@/api/entitycore/queries/assets';
import { EntityTypeDict } from '@/api/entitycore/types';

const querySchema = z.object({
  entityType: z.enum(EntityTypeDict),
  entityId: z.uuid(),
  assetId: z.uuid(),
  virtualLabId: z.uuid().optional(),
  projectId: z.uuid().optional(),
});

const NOT_KEPT = { 'Cache-Control': 'private, no-store' };

/**
 * Sends the browser to the temporary address that entitycore gives for the file of an asset. The
 * browser then reads the file from the storage, not through this server.
 *
 * @returns 307 to that address, 400 when the query is not valid, else entitycore's own answer
 */
export async function GET(request: NextRequest) {
  const query = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!query.success) {
    return NextResponse.json({ error: query.error.issues }, { status: 400, headers: NOT_KEPT });
  }

  const { entityType, entityId, assetId, virtualLabId, projectId } = query.data;
  const { url, headers } = await buildAssetDownloadRequest({
    entityType,
    entityId,
    id: assetId,
    ctx: virtualLabId && projectId ? { virtualLabId, projectId } : null,
  });
  const response = await fetch(url, { headers, redirect: 'manual', signal: request.signal });

  const address = response.headers.get('location');
  if (address) return NextResponse.redirect(address, { status: 307, headers: NOT_KEPT });

  return new Response(response.body, {
    status: response.status,
    headers: {
      ...NOT_KEPT,
      'Content-Type': response.headers.get('content-type') ?? 'application/octet-stream',
    },
  });
}
