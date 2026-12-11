'use client';

import { parseAsString, parseAsStringLiteral, useQueryStates } from 'nuqs';

import { PillTabs, PillTabsContent, PillTabsList, PillTabsTrigger } from '@/ui/molecules/tabs';

import type { ReactNode } from 'react';

export function AdminTabs<Key extends string>({
  tabs,
  resets = [],
}: {
  tabs: { key: Key; label: string; content: ReactNode; hidden?: boolean }[];
  /** Query params the tabs' lists and drawers own, cleared when the tab changes. */
  resets?: string[];
}) {
  const shown = tabs.filter(({ hidden }) => !hidden);
  const keys = shown.map(({ key }) => key);
  const [state, setState] = useQueryStates(
    {
      tab: parseAsStringLiteral(keys).withDefault(keys[0]),
      ...Object.fromEntries(resets.map((key) => [key, parseAsString])),
    },
    { shallow: true }
  );
  const switchTo = (next: string) =>
    setState({
      tab: next as Key,
      ...Object.fromEntries(resets.map((key) => [key, null])),
    });

  return (
    <PillTabs value={state.tab ?? keys[0]} onValueChange={switchTo}>
      <PillTabsList className="h-10 bg-white p-0 shadow-sm">
        {shown.map(({ key, label }) => (
          <PillTabsTrigger
            key={key}
            value={key}
            className="data-[state=active]:bg-primary-9 hover:bg-neutral-1 hover:text-primary-9 text-primary-9 h-10 data-[state=active]:font-bold data-[state=active]:text-white"
          >
            {label}
          </PillTabsTrigger>
        ))}
      </PillTabsList>
      {shown.map(({ key, content }) => (
        <PillTabsContent key={key} value={key} className="mt-4">
          {content}
        </PillTabsContent>
      ))}
    </PillTabs>
  );
}
