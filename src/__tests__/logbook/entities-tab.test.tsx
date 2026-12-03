import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Editor } from '@tiptap/core';
import { afterEach, expect, test, vi } from 'vitest';

import { contentExtensions } from '@/features/logbook/blocks/extensions';
import { LogContext } from '@/features/logbook/log/context';
import { EntitiesTab } from '@/features/logbook/log/entities-tab';

import type { IEntity, ILogContext } from '@/features/logbook/types';

let answer: (entity: IEntity) => void = () => undefined;
vi.mock('@/features/logbook/api/entities', async (original) => ({
  ...(await original<object>()),
  entityQuery: (type: string, id: string) => ({
    queryKey: ['entity', type, id],
    queryFn: () => new Promise<IEntity>((resolve) => (answer = resolve)),
  }),
}));

let editor: Editor | null = null;
afterEach(() => editor?.destroy());

test('a name that arrives after the search was typed shows the entity', async () => {
  editor = new Editor({
    extensions: contentExtensions,
    content: {
      type: 'doc',
      content: [{ type: 'entity', attrs: { label: 'Old name', type: 'circuit', entityId: 'c-1' } }],
    },
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <LogContext.Provider value={{ project: {}, logId: 'log' } as unknown as ILogContext}>
        <EntitiesTab editor={editor as never} onShow={vi.fn()} />
      </LogContext.Provider>
    </QueryClientProvider>
  );
  fireEvent.change(screen.getByLabelText('Search the entities of this page'), {
    target: { value: 'renamed' },
  });
  expect(await screen.findByText(/No entity matches/)).toBeTruthy();

  await act(async () => answer({ id: 'c-1', name: 'CA1 renamed' } as IEntity));
  expect(await screen.findByText('CA1 renamed')).toBeTruthy();
  expect(screen.queryByText(/No entity matches/)).toBeNull();
});
