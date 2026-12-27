import { dehydrate, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { HydrateNow } from '@/query-provider/hydrate-now';
import { makeQueryClient } from '@/query-provider/query-client';

import type { ReactNode } from 'react';

const PROJECT_KEY = ['project'];

function stateWith(name: string) {
  const client = makeQueryClient();
  client.setQueryData(PROJECT_KEY, { name });
  return dehydrate(client);
}

function ProjectName({ label, load }: { label: string; load?: () => Promise<{ name: string }> }) {
  const { data } = useQuery({
    queryKey: PROJECT_KEY,
    queryFn: load ?? (() => new Promise<{ name: string }>(() => {})),
  });
  return (
    <p>
      {label}: {data?.name ?? 'no data'}
    </p>
  );
}

function page(state: ReturnType<typeof stateWith>, client = makeQueryClient()): ReactNode {
  return (
    <QueryClientProvider client={client}>
      <ProjectName label="toolbar" />
      <HydrateNow state={state}>
        <ProjectName label="content" />
      </HydrateNow>
    </QueryClientProvider>
  );
}

const textOf = (html: string) => html.replaceAll(/<!-- -->|<\/?p>/g, ' ').replaceAll(/\s+/g, ' ');

describe('HydrateNow', () => {
  it('gives the content its data in the HTML of the server, also when a parent uses the same query', () => {
    const text = textOf(renderToString(page(stateWith('Hippocampus'))));

    expect(text).toContain('toolbar : no data');
    expect(text).toContain('content : Hippocampus');
  });

  it('gives a parent the data in the browser without a request', async () => {
    const load = vi.fn(async () => ({ name: 'from a request' }));
    const client = makeQueryClient();
    render(
      <QueryClientProvider client={client}>
        <HydrateNow state={stateWith('Hippocampus')}>
          <ProjectName label="content" load={load} />
        </HydrateNow>
        <ProjectName label="menu" load={load} />
      </QueryClientProvider>
    );

    expect(await screen.findByText('menu: Hippocampus')).toBeInTheDocument();
    expect(screen.getByText('content: Hippocampus')).toBeInTheDocument();
    expect(load).not.toHaveBeenCalled();
  });

  it('keeps newer data the browser already has', () => {
    const state = stateWith('old name');
    const client = makeQueryClient();
    client.setQueryData(PROJECT_KEY, { name: 'new name' }, { updatedAt: Date.now() + 1000 });
    render(page(state, client));

    expect(screen.getByText('toolbar: new name')).toBeInTheDocument();
    expect(screen.getByText('content: new name')).toBeInTheDocument();
  });
});
