'use client';

import { Input, Segmented } from 'antd';
import { parseAsString, parseAsStringLiteral, useQueryState } from 'nuqs';

import { cn } from '@/utils/css-class';

import { SearchBox } from './search-box';

import type { DeletedScope } from '../api/admin-types';

const SCOPE_KEYS = ['live', 'all', 'deleted'] as const;
const SCOPES: Record<(typeof SCOPE_KEYS)[number], { label: string; params: DeletedScope }> = {
  live: { label: 'Live', params: {} },
  all: { label: 'All', params: { include_deleted: true } },
  deleted: { label: 'Deleted', params: { deleted_only: true } },
};
const SCOPE_OPTIONS = SCOPE_KEYS.map((value) => ({ value, label: SCOPES[value].label }));

export const shallow = { shallow: true };

const SEARCH_WIDTH = 'w-96! max-w-full';

export function useListFilters({
  scoped,
  placeholder,
  findIds,
}: {
  scoped?: boolean;
  placeholder: string;
  /** Lets the box open a lab or project from a pasted id or app link. */
  findIds?: boolean;
}) {
  const [query, setQuery] = useQueryState('q', parseAsString.withDefault('').withOptions(shallow));
  const [scope, setScope] = useQueryState(
    'deleted',
    parseAsStringLiteral(SCOPE_KEYS).withDefault('live').withOptions(shallow)
  );

  return {
    params: { query: query || undefined, ...(scoped ? SCOPES[scope].params : {}) },
    controls: (
      <div className={cn('flex flex-wrap gap-3', findIds ? 'items-start' : 'items-center')}>
        {findIds ? (
          <SearchBox
            key={query}
            initial={query}
            placeholder={placeholder}
            className={SEARCH_WIDTH}
            onNameSearch={setQuery}
          />
        ) : (
          <Input.Search
            key={query}
            allowClear
            defaultValue={query}
            placeholder={placeholder}
            onSearch={(value) => setQuery(value.trim())}
            className={SEARCH_WIDTH}
          />
        )}
        {scoped && (
          <Segmented
            value={scope}
            options={SCOPE_OPTIONS}
            onChange={(value) => setScope(value as (typeof SCOPE_KEYS)[number])}
          />
        )}
      </div>
    ),
  };
}
