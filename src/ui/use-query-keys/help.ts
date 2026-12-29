import type { TCellType } from '@/components/documentation/constants';

const prefix = 'help';

export const HELP_QUERY_KEYS = {
  entitycore: (cellType: TCellType, name: string) =>
    [prefix, 'entitycore', cellType, name] as const,
  entityTypes: (cellType: TCellType, activePage: number, pageSize: number, filter?: any) =>
    [prefix, 'entityTypes', cellType, activePage, pageSize, filter] as const,
};
