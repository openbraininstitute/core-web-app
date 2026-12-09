/** Balance the clear space around the tile field, without stretching artwork. */
export function landscapeArtworkLayout(width: number, height: number, copyRight: number) {
  const scale = Math.min((width * 0.64) / 1920, (height - 124) / 1080);
  const model = width - 370 * scale;
  // Reserve the widest model's full 760px frame throughout the rotation.
  const field = (copyRight + model - 380 * scale) / 2;
  return { scale, width: width / scale, fieldX: field / scale, modelX: model / scale };
}
