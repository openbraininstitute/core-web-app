/**
 * @file Gets the description of one workflow form.
 *
 * The description says which fields the form has and what you can type in them. obi-one keeps all
 * its forms in one big document. We need one form, so we take that one and what it points to, and
 * leave the rest.
 *
 * @example
 * const { components } = await getWorkflowSchema('CircuitSimulationScanConfig');
 *
 * const all = { Form: { $ref: '#/components/schemas/Cell' }, Cell: {}, Other: {} };
 * pickSchema(all, 'Form'); // Form and Cell, not Other
 */

import { isPlainObject, isString } from 'es-toolkit/compat';

import type { SchemaName } from '@/features/scan-config/types';

type TSchemas = Record<string, unknown>;

/** The part of obi-one's OpenAPI document that one form needs. */
export type TWorkflowSchemaDocument = { components: { schemas: TSchemas } };

const REFERENCE_PREFIX = '#/components/schemas/';

function referencesIn(node: unknown): string[] {
  if (Array.isArray(node)) return node.flatMap(referencesIn);
  if (!isPlainObject(node)) return [];

  return Object.entries(node as TSchemas).flatMap(([key, value]) =>
    key === '$ref' && isString(value) && value.startsWith(REFERENCE_PREFIX)
      ? [value.slice(REFERENCE_PREFIX.length)]
      : referencesIn(value)
  );
}

/** The schema `name` and every schema that it refers to, directly or through another one. */
export function pickSchema(schemas: TSchemas, name: string): TSchemas {
  const picked: TSchemas = {};
  const waiting = [name];

  while (waiting.length > 0) {
    const next = waiting.pop() as string;
    if (next in picked || !(next in schemas)) continue;
    picked[next] = schemas[next];
    waiting.push(...referencesIn(schemas[next]));
  }

  return picked;
}

/** Address in this app of one form's schema: a page can ask for it before its scripts run. */
export function workflowSchemaUrl(schemaName: SchemaName) {
  return `/api/workflow-schema/${schemaName}`;
}

/**
 * Reads the schema of one workflow form, without the rest of obi-one's OpenAPI document.
 *
 * @throws Error when the route answers with an error status
 */
export async function getWorkflowSchema(schemaName: SchemaName): Promise<TWorkflowSchemaDocument> {
  const url = workflowSchemaUrl(schemaName);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.json();
}
