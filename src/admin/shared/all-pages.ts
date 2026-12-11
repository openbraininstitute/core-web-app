/** Every row of a paged list: the first page, then the rest side by side. */
export async function allPages<Row>(
  pageSize: number,
  load: (page: number) => Promise<{ data: Row[]; pagination: { total: number } }>
) {
  const first = await load(1);
  const more = Math.max(Math.ceil(first.pagination.total / pageSize) - 1, 0);
  const rest = await Promise.all(Array.from({ length: more }, (_, i) => load(i + 2)));
  return [first, ...rest].flatMap(({ data }) => data);
}
