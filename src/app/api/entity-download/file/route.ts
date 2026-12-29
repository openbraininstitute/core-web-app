/**
 * @file The address `/api/entity-download/file`. It takes you to one file of an entity.
 *
 * The files are in a cloud storage. entitycore gives a link to a file, and that link works for a
 * short time. This address asks for the link and sends the browser there. So a page can ask for a
 * file early, with a link that never changes, and big files do not go through our server.
 *
 * @example
 * GET /api/entity-download/file?entityType=cell_morphology&entityId=<id>&assetId=<id>
 * // 307: go to the link of the file
 * // 400: something in the address is wrong
 * // 403, 404...: entitycore said no
 */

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
 * @returns 307 to that address, 400 when the query is not valid, else the status of entitycore's
 * error, or 502 when it gave no address. Never the content of a file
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

  await response.body?.cancel();
  return new Response(null, { status: response.ok ? 502 : response.status, headers: NOT_KEPT });
}
