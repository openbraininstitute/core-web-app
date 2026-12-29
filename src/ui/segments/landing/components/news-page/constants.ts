export const ButtonType = { File: 'file', Link: 'link' } as const;
export type TButtonType = (typeof ButtonType)[keyof typeof ButtonType];
