'use client';

import { parseAsStringLiteral, useQueryState } from 'nuqs';
import { useCallback } from 'react';

import { getScanConfigResultsTab, ScanConfigTabSearchParam } from '@/features/scan-config/helpers';
import {
  BaseScanConfigTabs,
  type TScanConfigActivity,
  type TScanConfigTabs,
} from '@/features/scan-config/types';

type TScanConfigTabId = TScanConfigTabs['id'];

/**
 * Active scan-config tab, held in the URL instead of component state.
 */
export function useScanConfigTab(
  activity: TScanConfigActivity,
  defaultTab: TScanConfigTabs,
  resultsTabId?: TScanConfigTabId
): [TScanConfigTabs, (tab: TScanConfigTabs) => void] {
  const tabIds: readonly TScanConfigTabId[] = [
    BaseScanConfigTabs.configuration,
    getScanConfigResultsTab(activity, resultsTabId).id,
  ];
  const [id, setId] = useQueryState(
    ScanConfigTabSearchParam,
    parseAsStringLiteral(tabIds).withDefault(defaultTab.id)
  );

  const setTab = useCallback((next: TScanConfigTabs) => setId(next.id), [setId]);

  return [{ id, __activity: activity } as TScanConfigTabs, setTab];
}
