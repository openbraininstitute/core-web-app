/**
 * @file The address `/api/workflow-schema/<name>`. It gives the description of one workflow form.
 *
 * A form asks for it when it opens. This file only checks the name and sends the answer. The work
 * is done in `workflow-schema-server.ts`.
 *
 * @example
 * GET /api/workflow-schema/CircuitSimulationScanConfig
 * // 200: the description of the form
 * // 404: there is no form with this name
 */

import { NextResponse } from 'next/server';

import { loadWorkflowSchema } from '@/api/one/workflow-schema-server';
import { type SchemaName, SchemaNameDict } from '@/features/scan-config/types';

const SCHEMA_NAMES: ReadonlySet<string> = new Set(Object.values(SchemaNameDict));

const isSchemaName = (name: string): name is SchemaName => SCHEMA_NAMES.has(name);

/**
 * Answers with the schema of one workflow form, which the browser keeps for a minute.
 *
 * @returns 200 with a `TWorkflowSchemaDocument`, or 404 when `name` is not in `SchemaNameDict`
 */
export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!isSchemaName(name)) return NextResponse.json({ error: 'Unknown schema' }, { status: 404 });

  return NextResponse.json(await loadWorkflowSchema(name), {
    headers: { 'Cache-Control': 'private, max-age=60' },
  });
}
