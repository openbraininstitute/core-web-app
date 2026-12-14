'use client';

import { Input, Segmented } from 'antd';
import { parseAsString, parseAsStringLiteral, useQueryState } from 'nuqs';

import { cn } from '@/utils/css-class';

import type { ComponentType } from 'react';
import type { DeletedScope } from '../api/admin-types';
import type { TSearchInputProps } from '../types';

const SCOPE_KEYS = ['live', 'all', 'deleted'] as const;
const SCOPES: Record<(typeof SCOPE_KEYS)[number], { label: string; params: DeletedScope }> = {
  live: { label: 'Live', params: {} },
  all: { label: 'All', params: { include_deleted: true } },
  deleted: { label: 'Deleted', params: { deleted_only: true } },
};
const SCOPE_OPTIONS = SCOPE_KEYS.map((value) => ({ value, label: SCOPES[value].label }));

export const shallow = { shallow: true };

function NameSearch({ initial, placeholder, className, onNameSearch }: TSearchInputProps) {
  return (
    <Input.Search
      allowClear
      defaultValue={initial}
      placeholder={placeholder}
      onSearch={(value) => onNameSearch(value.trim())}
      className={className}
    />
  );
}

export function useListFilters({
  scoped,
  placeholder,
  searchInput,
}: {
  scoped?: boolean;
  placeholder: string;
  searchInput?: ComponentType<TSearchInputProps>;
}) {
  const SearchInput = searchInput ?? NameSearch;
  const [query, setQuery] = useQueryState('q', parseAsString.withDefault('').withOptions(shallow));
  const [scope, setScope] = useQueryState(
    'deleted',
    parseAsStringLiteral(SCOPE_KEYS).withDefault('live').withOptions(shallow)
  );

  return {
    params: { query: query || undefined, ...(scoped ? SCOPES[scope].params : {}) },
    controls: (
      <div className={cn('flex flex-wrap gap-3', searchInput ? 'items-start' : 'items-center')}>
        <SearchInput
          key={query}
          initial={query}
          placeholder={placeholder}
          className="w-96! max-w-full"
          onNameSearch={setQuery}
        />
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
