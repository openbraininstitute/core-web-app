/** Assign in this order and keep a part's tone as other parts come and go. */
export const MeterTone = {
  Ink: 'ink',
  Deep: 'deep',
  Mid: 'mid',
  Light: 'light',
  Muted: 'muted',
  Hatched: 'hatched',
} as const;
export type TMeterTone = (typeof MeterTone)[keyof typeof MeterTone];

export type TMeterPart = { key: string; label: string; value: number; tone: TMeterTone };
