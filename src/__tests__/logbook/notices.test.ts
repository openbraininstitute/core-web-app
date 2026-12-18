import { expect, test } from 'vitest';

import { CollaborationNotices } from '@/features/logbook/collaboration/notices';

const writer = (clientIds: readonly unknown[], actor: unknown = {}) =>
  JSON.stringify({
    type: 'writer',
    clientIds,
    actor: { userId: 'u-bob', label: 'bob-claude', via: 'agent', ...Object(actor) },
  });

test('a writer notice names its clients, and renders nothing', () => {
  const Notices = new CollaborationNotices();
  let renders = 0;
  Notices.subscribe(() => {
    renders += 1;
  });
  expect(Notices.receive(writer([41, 42]))).not.toBeNull();
  expect(Notices.writerOf(41)).toEqual({ userId: 'u-bob', label: 'bob-claude', via: 'agent' });
  expect(Notices.writerOf(42)?.label).toBe('bob-claude');
  expect(Notices.writerOf(43)).toBeUndefined();
  expect(renders).toBe(0);
});

test('the subagents of one person are numbered by session, the first keeps its label', () => {
  const Notices = new CollaborationNotices();
  const present = (sessionId?: string) =>
    JSON.stringify({
      type: 'present',
      actor: { label: 'Ann (claude-code)', via: 'agent', ...(sessionId ? { sessionId } : {}) },
      blockIds: [],
      ttlSeconds: 30,
    });
  Notices.receive(present('s1'), 0);
  Notices.receive(present('s2'), 0);
  Notices.receive(writer([7], { label: 'Ann (claude-code)', sessionId: 's3' }));
  Notices.receive(present('s1'), 0);
  Notices.receive(present(), 0);
  expect(Notices.snapshot().agents.map((agent) => agent.label)).toEqual([
    'Ann (claude-code) 2',
    'Ann (claude-code)',
  ]);
  expect(Notices.writerOf(7)?.label).toBe('Ann (claude-code) 3');
  expect(Notices.receive(writer([8], { sessionId: 4 }))).not.toBeNull();
  expect(Notices.writerOf(8)).toEqual({ userId: 'u-bob', label: 'bob-claude', via: 'agent' });
});

test('a pages notice is read and renders nothing', () => {
  const Notices = new CollaborationNotices();
  let renders = 0;
  Notices.subscribe(() => {
    renders += 1;
  });
  expect(Notices.receive(JSON.stringify({ type: 'pages' }))).toEqual({ type: 'pages' });
  expect(renders).toBe(0);
});

test('a malformed writer notice is dropped', () => {
  const Notices = new CollaborationNotices();
  expect(Notices.receive(writer(['41']))).toBeNull();
  expect(Notices.receive(writer([1.5]))).toBeNull();
  expect(Notices.receive(writer([7], { label: 3 }))).toBeNull();
  expect(Notices.writerOf(7)).toBeUndefined();
});

test('the oldest writers leave once 1000 are known', () => {
  const Notices = new CollaborationNotices();
  Notices.receive(writer([0]));
  Notices.receive(writer(Array.from({ length: 1000 }, (_, i) => i + 1)));
  expect(Notices.writerOf(0)).toBeUndefined();
  expect(Notices.writerOf(1)).toBeDefined();
  expect(Notices.writerOf(1000)).toBeDefined();
});

test('after a re-join, the server’s new peer list counts even with a smaller number', () => {
  const peers = (seq: number, label: string) =>
    JSON.stringify({
      type: 'peers',
      seq,
      peers: [{ joinId: 'j1', userId: 'u-1', label, via: 'ui' }],
    });
  const Notices = new CollaborationNotices();
  Notices.receive(peers(57, 'left long ago'));
  Notices.connected();
  Notices.receive(peers(1, 'here now'));
  expect(Notices.snapshot().peers.map((p) => p.label)).toEqual(['here now']);
  Notices.receive(peers(0, 'an older list'));
  expect(Notices.snapshot().peers.map((p) => p.label)).toEqual(['here now']);
});

test('refused(at) sets rejoinAt and notifies; joined() clears it', () => {
  const Notices = new CollaborationNotices();
  expect(Notices.snapshot().rejoinAt).toBeNull();
  let renders = 0;
  Notices.subscribe(() => {
    renders += 1;
  });
  Notices.refused(1234);
  expect(Notices.snapshot().rejoinAt).toBe(1234);
  Notices.joined();
  expect(Notices.snapshot().rejoinAt).toBeNull();
  Notices.joined();
  expect(renders).toBe(2);
});

test('saved: own moves both times, a save of others only the page time, no field counts as own', () => {
  const Notices = new CollaborationNotices();
  Notices.receive(JSON.stringify({ type: 'saved', own: false }), 1000);
  expect(Notices.snapshot()).toMatchObject({ savedAt: null, pageSavedAt: 1000 });
  Notices.receive(JSON.stringify({ type: 'saved', own: true }), 2000);
  expect(Notices.snapshot()).toMatchObject({ savedAt: 2000, pageSavedAt: 2000 });
  Notices.receive(JSON.stringify({ type: 'saved' }), 3000);
  expect(Notices.snapshot()).toMatchObject({ savedAt: 3000, pageSavedAt: 3000 });
});

test('an edited notice is read with its time as a number, and renders nothing; a malformed one is dropped', () => {
  const Notices = new CollaborationNotices();
  let renders = 0;
  Notices.subscribe(() => {
    renders += 1;
  });
  const edited = (fields: Record<string, unknown>) =>
    Notices.receive(
      JSON.stringify({
        type: 'edited',
        pageId: 'p-1',
        actorIds: [7, 9],
        at: '2026-12-02T10:00:00.000Z',
        ...fields,
      })
    );
  expect(edited({})).toEqual({
    type: 'edited',
    pageId: 'p-1',
    actorIds: [7, 9],
    at: Date.parse('2026-12-02T10:00:00.000Z'),
  });
  expect(edited({ pageId: 3 })).toBeNull();
  expect(edited({ actorIds: ['7'] })).toBeNull();
  expect(edited({ at: 'yesterday' })).toBeNull();
  expect(edited({ at: undefined })).toBeNull();
  expect(renders).toBe(0);
});
