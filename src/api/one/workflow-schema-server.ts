/**
 * @file On the server: reads the big document of obi-one and keeps the part for one form.
 *
 * The big download happens on our server, not on your computer. The server remembers the small part
 * for a minute, so the next person does not wait for it.
 *
 * The browser cannot use this file. It calls `/api/workflow-schema/<name>`, which uses it.
 *
 * @example
 * const { components } = await loadWorkflowSchema('CircuitSimulationScanConfig');
 */

import 'server-only';

import { cacheLife } from 'next/cache';

import { pickSchema } from '@/api/one/workflow-schema';
import { config } from '@/config';

import type { TWorkflowSchemaDocument } from '@/api/one/workflow-schema';
import type { SchemaName } from '@/features/scan-config/types';

/**
 * Reads obi-one's OpenAPI document on the server and keeps the part that one form needs. That part
 * stays in the server's memory and is read again from obi-one after a minute.
 *
 * @throws Error when obi-one answers with an error status
 */
export async function loadWorkflowSchema(schemaName: SchemaName): Promise<TWorkflowSchemaDocument> {
  'use cache';
  cacheLife('minutes');

  const url = `${config.OBI_ONE_URL}/openapi.json`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  const document: TWorkflowSchemaDocument = await response.json();

  return { components: { schemas: pickSchema(document.components.schemas, schemaName) } };
}
