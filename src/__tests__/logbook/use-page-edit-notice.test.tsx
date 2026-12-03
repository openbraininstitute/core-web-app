import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { CollaborationNotice } from '@/api/logbook/types';
import { PageEdits } from '@/features/logbook/collaboration/page-edits';
import { usePageEditNotice } from '@/features/logbook/hooks/use-page-edit-notice';
import { LogRailContext } from '@/features/logbook/log/context';

import type { ReactNode } from 'react';
import type { IContributor } from '@/api/logbook/types';
import type { ILogRail } from '@/features/logbook/types';

const load = vi.fn<() => Promise<IContributor[]>>();
vi.mock('@/features/logbook/api/contributors', () => ({
  contributorsQuery: () => ({ queryKey: ['contributors'], queryFn: () => load() }),
}));

const edited = (at: number) =>
  ({ type: CollaborationNotice.Edited, pageId: 'b', at, actorIds: [3] }) as const;
const bob = { actorId: 3, userId: 'bob', label: 'Bob', via: 'ui', lastAt: '' } as IContributor;

function hook() {
  const edits = new PageEdits();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <LogRailContext.Provider value={{ edits } as unknown as ILogRail}>
        {children}
      </LogRailContext.Provider>
    </QueryClientProvider>
  );
  const { result } = renderHook(() => usePageEditNotice('log', {} as never, 'me'), { wrapper });
  return { edits, notify: result.current };
}

test('a notice that comes while a new writer is read waits for the read, and names them', async () => {
  load.mockReset();
  let answer: (rows: IContributor[]) => void = () => undefined;
  load.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
  const { edits, notify } = hook();
  const first = notify(edited(100));
  const second = notify(edited(200));
  answer([bob]);
  await Promise.all([first, second]);
  expect(load).toHaveBeenCalledTimes(1);
  expect(edits.snapshot().toast).toMatchObject({ at: 200, actors: [{ name: 'Bob' }] });
});

test('a failed read is tried again on the next notice', async () => {
  load.mockReset();
  load.mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce([bob]);
  const { edits, notify } = hook();
  await notify(edited(100));
  expect(edits.snapshot().toast?.actors.map((actor) => actor.name)).toEqual(['Someone']);
  await notify(edited(200));
  expect(load).toHaveBeenCalledTimes(2);
  expect(edits.snapshot().toast?.actors.map((actor) => actor.name)).toEqual(['Bob']);
});
