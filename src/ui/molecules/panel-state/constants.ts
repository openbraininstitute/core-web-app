export const PanelStatus = { Loading: 'loading', Empty: 'empty', Failed: 'failed' } as const;

export type TPanelStatus = (typeof PanelStatus)[keyof typeof PanelStatus];
