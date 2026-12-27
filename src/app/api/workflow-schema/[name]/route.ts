import { NextResponse } from 'next/server';

import { loadWorkflowSchema } from '@/api/one/workflow-schema-server';
import { type SchemaName, SchemaNameDict } from '@/features/scan-config/types';

const SCHEMA_NAMES: ReadonlySet<string> = new Set(Object.values(SchemaNameDict));

const isSchemaName = (name: string): name is SchemaName => SCHEMA_NAMES.has(name);

export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!isSchemaName(name)) return NextResponse.json({ error: 'Unknown schema' }, { status: 404 });

  return NextResponse.json(await loadWorkflowSchema(name), {
    headers: { 'Cache-Control': 'private, max-age=60' },
  });
}
