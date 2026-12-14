const GRID_PARAMS = ['page', 'size', 'sort'] as const;
type TGridParam = (typeof GRID_PARAMS)[number];

/** The query param a grid with this `urlKey` keeps its page, size or sort in. */
export const gridParam = (urlKey: string | undefined, key: TGridParam) =>
  urlKey ? `${urlKey}-${key}` : key;

/** Every query param of the grids with these `urlKey`s; `undefined` is an unkeyed grid. */
export const gridParams = (...urlKeys: Array<string | undefined>) =>
  urlKeys.flatMap((urlKey) => GRID_PARAMS.map((key) => gridParam(urlKey, key)));
