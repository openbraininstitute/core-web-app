'use client';

import { parseAsStringLiteral, useQueryState } from 'nuqs';
import { useCallback } from 'react';

import { ScanConfigResultsTab, ScanConfigTabSearchParam } from '@/features/scan-config/helpers';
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
  resultsTab?: TScanConfigTabs
): [TScanConfigTabs, (tab: TScanConfigTabs) => void] {
  const tabIds: readonly TScanConfigTabId[] = [
    BaseScanConfigTabs.configuration,
    (resultsTab ?? ScanConfigResultsTab[activity]).id,
  ];
  const [id, setId] = useQueryState(
    ScanConfigTabSearchParam,
    parseAsStringLiteral(tabIds).withDefault(defaultTab.id)
  );

  const setTab = useCallback((next: TScanConfigTabs) => setId(next.id), [setId]);

  return [{ id, __activity: activity } as TScanConfigTabs, setTab];
}
