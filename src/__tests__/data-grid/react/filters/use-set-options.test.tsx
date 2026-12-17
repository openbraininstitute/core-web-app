import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { FilterOptionsKind } from '@/features/data-grid/core';
import { useSetOptions } from '@/features/data-grid/react/filters/use-set-options';

import type { ReactNode } from 'react';
import type { TFilterOptionsSource } from '@/features/data-grid/core';
import type { IFilterEditorContext } from '@/features/data-grid/react/filters/context';

const facets = {
  workflow_type: [
    { id: 'id-b', label: 'b_type', count: 2, type: 'workflow_type' },
    { id: 'id-a', label: 'a_type', count: 5, type: 'workflow_type' },
  ],
};

function options(source: TFilterOptionsSource) {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const ctx = { facets } as unknown as IFilterEditorContext;
  return renderHook(() => useSetOptions(source, 'workflow_type', ctx), { wrapper }).result.current
    .options;
}

describe('useSetOptions — facet options', () => {
  it('lists the buckets as the API returns them by default', () => {
    expect(options({ kind: FilterOptionsKind.Facets }).map((o) => [o.label, o.value])).toEqual([
      ['b_type', 'b_type'],
      ['a_type', 'a_type'],
    ]);
  });

  it('shows the formatted label and still sends the bucket label', () => {
    const [first] = options({
      kind: FilterOptionsKind.Facets,
      formatLabel: (label) => label.toUpperCase(),
    });
    expect(first).toMatchObject({ label: 'B_TYPE', value: 'b_type', count: 2 });
  });

  it('orders the buckets by their sort key', () => {
    const sorted = options({ kind: FilterOptionsKind.Facets, sortKey: (label) => label });
    expect(sorted.map((o) => o.value)).toEqual(['a_type', 'b_type']);
  });
});
