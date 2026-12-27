import { dehydrate, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import { Suspense, use } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import superjson from 'superjson';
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

  describe('with data that follows in the same response', () => {
    const NOTHING = { mutations: [], queries: [] };

    function lateState(answer: Promise<{ name: string }>) {
      const server = makeQueryClient();
      void server.prefetchQuery({ queryKey: PROJECT_KEY, queryFn: () => answer });
      return dehydrate(server);
    }

    function arrivedState(name: string) {
      const { mutations, queries } = lateState(new Promise(() => {}));
      const answer = superjson.serialize({ name });
      const promise = Promise.resolve(answer);
      vi.spyOn(promise, 'then').mockImplementation(async (read) => read?.(answer) as never);
      return { mutations, queries: [{ ...queries[0], promise }] };
    }

    function pageWith(late: ReturnType<typeof lateState>, content: ReactNode) {
      return (
        <QueryClientProvider client={makeQueryClient()}>
          <Suspense fallback="loading the content">
            <HydrateNow state={NOTHING} late={late}>
              {content}
            </HydrateNow>
          </Suspense>
        </QueryClientProvider>
      );
    }

    it('waits for it, and asks for it when it does not come', async () => {
      const load = vi.fn(async () => ({ name: 'from a request' }));
      const content = <ProjectName label="content" load={load} />;

      const page = render(pageWith(lateState(Promise.resolve({ name: 'late' })), content));
      expect(screen.getByText('content: no data')).toBeInTheDocument();
      expect(await screen.findByText('content: late')).toBeInTheDocument();
      expect(load).not.toHaveBeenCalled();
      page.unmount();

      render(pageWith(lateState(Promise.reject(new Error('cut off'))), content));
      expect(await screen.findByText('content: from a request')).toBeInTheDocument();
      expect(load).toHaveBeenCalledOnce();
    });

    it('starts the browser with the page of the server, also when the data came first', async () => {
      const load = vi.fn(async () => ({ name: 'from a request' }));
      const content = <ProjectName label="content" load={load} />;
      const container = document.createElement('div');
      container.innerHTML = renderToString(pageWith(lateState(new Promise(() => {})), content));
      expect(textOf(container.innerHTML)).toContain('content : no data');

      const onRecoverableError = vi.fn();
      await act(async () => {
        hydrateRoot(container, pageWith(arrivedState('early'), content), { onRecoverableError });
      });

      await waitFor(() => expect(container).toHaveTextContent('content: early'));
      expect(onRecoverableError).not.toHaveBeenCalled();
      expect(load).not.toHaveBeenCalled();
    });

    it('still gives the data when React drops its first try to draw the content', async () => {
      const load = vi.fn(async () => ({ name: 'from a request' }));
      let showContent = () => {};
      const code = new Promise<void>((resolve) => {
        showContent = resolve;
      });
      function SlowContent() {
        use(code);
        return <ProjectName label="content" load={load} />;
      }

      await act(async () => {
        render(pageWith(arrivedState('early'), <SlowContent />));
      });
      expect(screen.getByText('loading the content')).toBeInTheDocument();

      await act(async () => showContent());
      expect(await screen.findByText('content: early')).toBeInTheDocument();
      expect(load).not.toHaveBeenCalled();
    });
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
