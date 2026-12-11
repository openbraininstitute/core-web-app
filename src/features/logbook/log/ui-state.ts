import type { IFilesView } from '@/features/logbook/types';

const seeds = new Set<string>();
export const markSeed = (logId: string): void => void seeds.add(logId);
export const takeSeed = (logId: string): boolean => seeds.delete(logId);

const NO_VIEW: IFilesView = { folders: new Set(), folded: new Set(), shut: new Set() };
const views = new Map<string, IFilesView>();

/** Kept outside React, one per log opened in this tab: the Files tab unmounts when the rail shows another tab or another page becomes active. */
export const viewOf = (logId: string): IFilesView => views.get(logId) ?? NO_VIEW;

export const keepView = (logId: string, view: IFilesView): void => void views.set(logId, view);
