export const CellType = { MType: 'm-type', EType: 'e-type' } as const;
export type TCellType = (typeof CellType)[keyof typeof CellType];
