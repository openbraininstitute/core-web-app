/**
 * @file On the server: reads the big document of obi-one and keeps the part for one form.
 *
 * The big download happens on our server, not on your computer. The server keeps the document in
 * its memory. At most once a minute it asks obi-one "which version are you?", which is a tiny
 * answer. Same version: it uses the document it has. New version: it downloads the document again.
 *
 * Nothing runs when nobody opens a form.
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

type TObiOneVersion = { app_version: string | null; commit_sha: string | null };
type TObiOneDocument = TWorkflowSchemaDocument & { info?: { version: string } };

const LOCAL_CHANGES_SUFFIX = '-dirty';

async function readObiOne<T>(path: string): Promise<T> {
  const url = `${config.OBI_ONE_URL}${path}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.json();
}

async function readVersion(): Promise<TObiOneVersion> {
  'use cache';
  cacheLife('minutes');

  return readObiOne('/version');
}

function isFromVersion(document: TObiOneDocument, version: TObiOneVersion | null) {
  if (!version?.app_version || version.app_version.endsWith(LOCAL_CHANGES_SUFFIX)) return false;
  return document.info?.version === version.app_version;
}

async function readSchemas(version: TObiOneVersion | null) {
  'use cache';

  const document = await readObiOne<TObiOneDocument>('/openapi.json');
  if (isFromVersion(document, version)) cacheLife('max');
  else cacheLife('minutes');

  return document.components.schemas;
}

/**
 * Reads obi-one's OpenAPI document on the server and keeps the part that one form needs. The
 * document stays in the server's memory until obi-one has a new version. When that version is not
 * known for sure, the document is read again after a minute.
 *
 * @throws Error when obi-one answers the document with an error status
 */
export async function loadWorkflowSchema(schemaName: SchemaName): Promise<TWorkflowSchemaDocument> {
  const version = await readVersion().catch(() => null);
  const schemas = await readSchemas(version);

  return { components: { schemas: pickSchema(schemas, schemaName) } };
}
