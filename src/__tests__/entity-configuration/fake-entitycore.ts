import { get, omit } from 'es-toolkit/compat';

type TRow = { id: string } & Record<string, unknown>;
type TRequest = { path: string; query: Record<string, unknown> };

const NOT_FILTERS = ['page', 'page_size', 'with_facets', 'expand', 'order_by', 'ilike_search'];
const DEFAULT_PAGE_SIZE = 100;

let tables: Record<string, TRow[]> = {};
let files: Record<string, unknown> = {};

const requests: TRequest[] = [];

export function seed(rows: Record<string, TRow[]>, assetFiles: Record<string, unknown> = {}) {
  tables = rows;
  files = assetFiles;
  requests.length = 0;
}

export const queriesTo = (route: string) =>
  requests.filter((request) => request.path === `/${route}`).map((request) => request.query);

function pluck(row: unknown, [key, ...rest]: string[]): unknown[] {
  const value = get(row, key);
  const values = Array.isArray(value) ? value : [value];
  return rest.length ? values.flatMap((item) => pluck(item, rest)) : values;
}

function matches(row: TRow, key: string, wanted: unknown) {
  const listed = [wanted].flat().map(String);
  if (listed.length === 0) return true;
  const excludes = key.endsWith('__not_in');
  const path = key.replace(/__(not_)?in$/, '').split('__');
  return pluck(row, path).some((value) => listed.includes(String(value))) !== excludes;
}

export const fakeEntityCoreApi = {
  async get(
    path: string,
    options: { queryParams?: Record<string, unknown>; headers?: Record<string, string> } = {}
  ) {
    const { headers = {}, queryParams: query = {} } = options;
    if (headers['virtual-lab-id'] !== 'lab' || headers['project-id'] !== 'project')
      throw new Error(`403 ${path}`);
    requests.push({ path, query });

    const [route, id, , assetId] = path.slice(1).split('/');

    const rows = tables[route] ?? [];
    if (id) {
      const row = rows.find((candidate) => candidate.id === id);
      if (!row) throw new Error(`404 ${path}`);
      return assetId ? new Response(JSON.stringify(files[assetId])) : row;
    }

    const found = rows.filter((row) =>
      Object.entries(omit(query, NOT_FILTERS)).every(([key, value]) => matches(row, key, value))
    );
    const page = Number(query.page ?? 1);
    const pageSize = Number(query.page_size ?? DEFAULT_PAGE_SIZE);
    return {
      data: found.slice((page - 1) * pageSize, page * pageSize),
      pagination: { page, page_size: pageSize, total_items: found.length },
      facets: query.with_facets ? {} : null,
    };
  },
};
