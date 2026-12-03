/** Shuffle the image pool, avoiding the previous page's opening image. */
export function randomTileImageOrder(
  previousFirst?: number,
  random = Math.random,
  count = 3
): number[] {
  const order = Array.from({ length: count }, (_, index) => index);
  for (let i = order.length - 1; i > 0; i--) {
    const other = Math.floor(random() * (i + 1));
    [order[i], order[other]] = [order[other], order[i]];
  }
  if (order[0] === previousFirst) order.push(order.shift() as number);
  return order;
}
