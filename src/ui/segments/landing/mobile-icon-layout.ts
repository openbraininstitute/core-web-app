/** Reserve the complete turning tile and its shadow, rather than clipping its face at the canvas edge. */
const envelope = (radius: number) => radius * 1.25 + 16;

export function mobileIconLayout(span: number, modelY: number, foot: number, random: () => number) {
  const base = Math.max(106, Math.min(112, span * 0.103));
  const scales = [1, 1.12, 1.24, 1.36, 1.48];
  for (let i = scales.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [scales[i], scales[j]] = [scales[j], scales[i]];
  }
  const offset = Math.min(
    Math.max(230, base * 2.5),
    modelY - envelope(base * 1.48) - 24,
    foot - modelY - envelope(base * 1.48) - 24
  );
  return [
    { x: 930 - span * 0.32, y: modelY, r: Math.min(base * scales[0], (span * 0.18 - 24) / 1.25) },
    { x: 930 - span * 0.27, y: modelY - offset, r: base * scales[1] },
    { x: 930 + span * 0.27, y: modelY - offset, r: base * scales[2] },
    { x: 930 - span * 0.27, y: modelY + offset, r: base * scales[3] },
    { x: 930 + span * 0.27, y: modelY + offset, r: base * scales[4] },
  ];
}
