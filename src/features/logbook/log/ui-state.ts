const seeds = new Set<string>();
export const markSeed = (logId: string): void => void seeds.add(logId);
export const takeSeed = (logId: string): boolean => seeds.delete(logId);

let openFolder: { readonly logId: string; readonly key: string } | null = null;

/** The artifact folder last open in a log. Kept outside React: the Artifacts tab unmounts when the rail shows another tab. */
export const openFolderOf = (logId: string): string =>
  openFolder?.logId === logId ? openFolder.key : '';

export const keepOpenFolder = (logId: string, key: string): void => {
  openFolder = { logId, key };
};
