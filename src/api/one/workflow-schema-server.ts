import 'server-only';

import { cacheLife } from 'next/cache';

import { pickSchema } from '@/api/one/workflow-schema';
import { config } from '@/config';

import type { TWorkflowSchemaDocument } from '@/api/one/workflow-schema';
import type { SchemaName } from '@/features/scan-config/types';

/** Kept in the server's memory and read again from obi-one after a minute. */
export async function loadWorkflowSchema(schemaName: SchemaName): Promise<TWorkflowSchemaDocument> {
  'use cache';
  cacheLife('minutes');

  const url = `${config.OBI_ONE_URL}/openapi.json`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  const document: TWorkflowSchemaDocument = await response.json();

  return { components: { schemas: pickSchema(document.components.schemas, schemaName) } };
}
