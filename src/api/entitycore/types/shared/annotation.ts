export const AnnotationType = { MType: 'mtype', EType: 'etype' } as const;
export type TAnnotationType = (typeof AnnotationType)[keyof typeof AnnotationType];
