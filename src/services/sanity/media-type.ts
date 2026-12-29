export const MediaType = { Image: 'image', Video: 'video' } as const;
export type TMediaType = (typeof MediaType)[keyof typeof MediaType];
