import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { PageKind } from '@/api/logbook/types';
import { agentActor, personActor } from '@/features/logbook/collaboration/actors';
import { editorsOf, PageEdits } from '@/features/logbook/collaboration/page-edits';
import { AGENT_TOAST_MS } from '@/features/logbook/constants';
import { NotifyPopover } from '@/features/logbook/log/menus';
import { PageEditToast } from '@/features/logbook/log/toasts';
import { ToastSource } from '@/features/logbook/types';

import type { IContributor, IPage } from '@/api/logbook/types';
import type { INotifySettings } from '@/features/logbook/types';

afterEach(() => vi.useRealTimers());

const contributor = (actorId: number, userId: string, label: string, agent = false) =>
  ({ actorId, userId, label, via: agent ? 'agent' : 'ui', lastAt: '' }) as IContributor;
const contributors = [
  contributor(1, 'me', 'Me'),
  contributor(2, 'me', 'me-claude', true),
  contributor(3, 'bob', 'Bob'),
];
const claude = agentActor('me-claude', 'me');
const bob = personActor('bob', 'Bob');

function store() {
  const Edits = new PageEdits();
  const counter = { renders: 0 };
  Edits.subscribe(() => {
    counter.renders += 1;
  });
  Edits.show('a');
  return { Edits, counter };
}

test('the writers of an edit: named once, without my own typing, with my agent', () => {
  expect(editorsOf([1], contributors, 'me')).toEqual([]);
  expect(editorsOf([1, 2, 3, 3], contributors, 'me').map((actor) => actor.name)).toEqual([
    'me-claude',
    'Bob',
  ]);
});

test('a writer the list does not name yet still counts, as Someone', () => {
  expect(editorsOf([99], contributors, 'me').map((actor) => actor.name)).toEqual(['Someone']);
});

test("a person's edit of another page marks that page and asks for a note", () => {
  const { Edits } = store();
  Edits.receive({ pageId: 'b', at: 100, actors: [bob] }, 1000);
  const edit = { pageId: 'b', at: 100, actors: [bob], receivedAt: 1000 };
  expect(Edits.snapshot()).toEqual({ unseen: { b: edit }, toast: edit });
});

test('every later save brings the note back, even after a dismiss; the mark stays as it was', () => {
  const { Edits, counter } = store();
  Edits.receive({ pageId: 'b', at: 100, actors: [bob] }, 1000);
  Edits.dismissToast();
  Edits.receive({ pageId: 'b', at: 200, actors: [bob] }, 1500);
  expect(Edits.snapshot().toast).toMatchObject({ at: 200, actors: [bob], receivedAt: 1500 });
  expect(Edits.snapshot().unseen['b']).toMatchObject({ at: 100, actors: [bob], receivedAt: 1000 });
  expect(counter.renders).toBe(3);
});

test('a second copy of a notice and an older one render nothing', () => {
  const { Edits, counter } = store();
  Edits.receive({ pageId: 'b', at: 100, actors: [bob] }, 1000);
  Edits.receive({ pageId: 'b', at: 100, actors: [bob] }, 1001);
  Edits.receive({ pageId: 'b', at: 50, actors: [bob] }, 1002);
  expect(counter.renders).toBe(1);
});

test('a writer who joins gets a note of their own, and both writers are on the mark', () => {
  const { Edits } = store();
  Edits.receive({ pageId: 'b', at: 100, actors: [bob] }, 1000);
  Edits.receive({ pageId: 'b', at: 200, actors: [claude] }, 2000);
  expect(Edits.snapshot().toast).toMatchObject({ actors: [claude], receivedAt: 2000 });
  expect(Edits.snapshot().unseen['b']).toMatchObject({ actors: [bob, claude], receivedAt: 1000 });
});

test('the page on show is never unseen, and showing a page clears its mark and its note', () => {
  const { Edits } = store();
  Edits.receive({ pageId: 'a', at: 300, actors: [claude] }, 3000);
  expect(Edits.snapshot().unseen).toEqual({});
  Edits.receive({ pageId: 'b', at: 400, actors: [claude] }, 4000);
  Edits.show('b');
  expect(Edits.snapshot()).toEqual({ unseen: {}, toast: null });
});

test('a late copy of a notice already seen does not mark the page again; a newer edit does', () => {
  const { Edits } = store();
  Edits.receive({ pageId: 'b', at: 200, actors: [claude] }, 2000);
  Edits.show('b');
  Edits.show('a');
  Edits.receive({ pageId: 'b', at: 200, actors: [claude] }, 4000);
  expect(Edits.snapshot().unseen).toEqual({});
  Edits.receive({ pageId: 'b', at: 400, actors: [claude] }, 5000);
  expect(Edits.snapshot().unseen['b']?.at).toBe(400);
});

test('leaving the log keeps nothing', () => {
  const { Edits } = store();
  Edits.receive({ pageId: 'b', at: 200, actors: [claude] }, 2000);
  Edits.clear();
  expect(Edits.snapshot()).toEqual({ unseen: {}, toast: null });
});

const pages: IPage[] = [
  {
    id: 'b',
    researchId: 'log',
    kind: PageKind.Section,
    title: 'Results',
    position: 1,
    version: 1,
    editedAt: '',
    editedBy: null,
  },
];
const settings: INotifySettings = {
  toasts: true,
  from: ToastSource.All,
  highlights: true,
  flags: true,
  otherPages: true,
};
const me = { userId: 'me', name: 'Me' } as never;
const toastOf = (Edits: PageEdits, notify = settings, onOpen = vi.fn()) => (
  <PageEditToast edits={Edits} pages={pages} settings={notify} me={me} onOpen={onOpen} />
);

test('an agent that writes in another page gets a note with the way to that page', () => {
  const Edits = new PageEdits();
  const onOpen = vi.fn();
  const shown = render(toastOf(Edits, settings, onOpen));
  expect(screen.queryByRole('status')).toBeNull();

  act(() => Edits.receive({ pageId: 'b', at: 100, actors: [bob, claude] }));
  expect(screen.getByRole('status').textContent).toContain('me-claude');
  expect(screen.getByRole('status').textContent).toContain('edited the page “Results”');
  fireEvent.click(screen.getByRole('button', { name: 'Open page' }));
  expect(onOpen).toHaveBeenCalledWith(pages[0]);

  shown.rerender(toastOf(Edits, { ...settings, toasts: false }, onOpen));
  expect(screen.queryByRole('status')).toBeNull();
});

test('a person who writes in another page gets a note, until "Other pages" is off', () => {
  const Edits = new PageEdits();
  const shown = render(toastOf(Edits, { ...settings, toasts: false }));
  act(() => Edits.receive({ pageId: 'b', at: 100, actors: [bob] }));
  expect(screen.getByRole('status').textContent).toContain('Bob');
  expect(screen.getByRole('status').textContent).toContain('edited the page “Results”');

  shown.rerender(toastOf(Edits, { ...settings, otherPages: false }));
  expect(screen.queryByRole('status')).toBeNull();
});

test('"Other pages" turned off also silences an agent there', () => {
  const Edits = new PageEdits();
  render(toastOf(Edits, { ...settings, otherPages: false }));
  act(() => Edits.receive({ pageId: 'b', at: 100, actors: [claude] }));
  expect(screen.queryByRole('status')).toBeNull();
});

test('the "Other pages" switch shows the setting and turns it off', () => {
  const onChange = vi.fn();
  render(<NotifyPopover settings={settings} onChange={onChange} onClose={vi.fn()} />);
  const toggle = screen.getByRole('switch', { name: /Other pages/ });
  expect(toggle).toHaveProperty('checked', true);
  fireEvent.click(toggle);
  expect(onChange).toHaveBeenCalledWith({ otherPages: false });
});

test('a dismissed note is gone and the mark on the page stays', () => {
  const Edits = new PageEdits();
  render(toastOf(Edits));
  act(() => Edits.receive({ pageId: 'b', at: 100, actors: [claude] }));
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }));
  expect(screen.queryByRole('status')).toBeNull();
  expect(Edits.snapshot().unseen['b']).toBeDefined();
});

test('a note that timed out does not come back when the toast is drawn anew', () => {
  vi.useFakeTimers();
  const Edits = new PageEdits();
  const first = render(toastOf(Edits));
  act(() => Edits.receive({ pageId: 'b', at: 100, actors: [claude] }));
  expect(screen.getByRole('status')).toBeTruthy();
  act(() => void vi.advanceTimersByTime(AGENT_TOAST_MS + 50));
  expect(Edits.snapshot().toast).toBeNull();
  first.unmount();
  render(toastOf(Edits));
  expect(screen.queryByRole('status')).toBeNull();
});
