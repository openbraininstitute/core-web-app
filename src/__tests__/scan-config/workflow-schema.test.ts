import { afterEach, describe, expect, it, vi } from 'vitest';

import { loadWorkflowSchema } from '@/api/one/workflow-schema-server';
import { GET } from '@/app/api/workflow-schema/[name]/route';
import {
  dereferenceObiOneOpenApi,
  fetchSchema,
} from '@/features/scan-config/components/hooks/schema';
import { SchemaNameDict } from '@/features/scan-config/types';

const { cacheLife } = vi.hoisted(() => ({ cacheLife: vi.fn() }));
vi.mock('next/cache', () => ({ cacheLife }));

const FORM = SchemaNameDict.SkeletonizationScanConfig;
const VERSION = '2026.12.15';

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });

const openApi = (version = VERSION) => ({
  openapi: '3.1.0',
  info: { title: 'obi-one', version },
  paths: { '/declared/task': { post: { requestBody: ref('Task') } } },
  components: {
    schemas: {
      [FORM]: {
        type: 'object',
        properties: {
          type: { const: FORM },
          initialize: { ...ref('Initialize'), title: 'Setup' },
          neuron_sets: { additionalProperties: { oneOf: [ref('NeuronSet'), ref('AllNeurons')] } },
        },
      },
      Initialize: { type: 'object', properties: { meshes: { items: ref('Mesh') } } },
      Mesh: { type: 'object', properties: { parent: ref('Mesh') } },
      NeuronSet: { type: 'object', properties: { size: { type: 'integer' } } },
      AllNeurons: { type: 'object', properties: { note: { const: '#/components/schemas/Task' } } },
      Task: { type: 'object', properties: { config: ref(FORM) } },
    },
  },
});

function stubFetch(answer: (url: string) => Response | Promise<Response>) {
  const fetchMock = vi.fn(async (url: string) => answer(url));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const obiOne = (version: () => Response, document = openApi()) =>
  stubFetch((url) => (url.endsWith('/version') ? version() : Response.json(document)));

const runs = (app_version: string | null) => () =>
  Response.json({ app_name: 'obi-one', app_version, commit_sha: 'c8020d9' });

const callRoute = (name: string) =>
  GET(new Request(`https://app.test/api/workflow-schema/${name}`), {
    params: Promise.resolve({ name }),
  });

describe('workflow form schema', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    cacheLife.mockClear();
  });

  it('keeps the form and every schema it refers to, and nothing else', async () => {
    stubFetch(() => Response.json(openApi()));

    const { components } = await loadWorkflowSchema(FORM);

    expect(Object.keys(components.schemas).sort()).toEqual(
      [FORM, 'AllNeurons', 'Initialize', 'Mesh', 'NeuronSet'].sort()
    );
  });

  it('gives the browser the same form as the whole document', async () => {
    const fetchMock = stubFetch((url) =>
      url.endsWith('/openapi.json')
        ? Response.json(openApi())
        : callRoute(url.replace('/api/workflow-schema/', ''))
    );
    const whole = (await dereferenceObiOneOpenApi(openApi())) as ReturnType<typeof openApi>;

    await expect(fetchSchema({ schemaName: FORM })).resolves.toEqual(
      whole.components.schemas[FORM]
    );
    expect(fetchMock.mock.calls[0][0]).toBe(`/api/workflow-schema/${FORM}`);
  });

  it('lets the browser keep the answer for one minute, for this user only', async () => {
    stubFetch(() => Response.json(openApi()));

    const response = await callRoute(FORM);

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, max-age=60');
  });

  it('answers 404 for a name that is not a form, without asking obi-one', async () => {
    const fetchMock = stubFetch(() => Response.json(openApi()));

    expect((await callRoute('Task')).status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fails when obi-one or the route fails, so the error is not kept as a form', async () => {
    stubFetch(() => new Response('down', { status: 503 }));

    await expect(loadWorkflowSchema(FORM)).rejects.toThrow('503');
    await expect(fetchSchema({ schemaName: FORM })).rejects.toThrow('503');
  });

  it('asks for the version each minute and keeps the document of that version', async () => {
    const fetchMock = obiOne(runs(VERSION));

    await loadWorkflowSchema(FORM);

    expect(fetchMock.mock.calls.map(([url]) => url.split('/').at(-1))).toEqual([
      'version',
      'openapi.json',
    ]);
    expect(cacheLife.mock.calls).toEqual([['minutes'], ['max']]);
  });

  it.each([
    ['comes from another version', runs('2026.12.16'), openApi()],
    ['has no version', runs(null), openApi('0.0.0')],
    ['has local changes', runs(`${VERSION}-dirty`), openApi(`${VERSION}-dirty`)],
    ['comes without an answer to the version', () => new Response('', { status: 404 }), openApi()],
  ])('gives the form but keeps the document only a minute when it %s', async (_, version, document) => {
    obiOne(version, document);

    const { components } = await loadWorkflowSchema(FORM);

    expect(components.schemas).toHaveProperty(FORM);
    expect(cacheLife).toHaveBeenLastCalledWith('minutes');
    expect(cacheLife).not.toHaveBeenCalledWith('max');
  });
});
