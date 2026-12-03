import { Editor } from '@tiptap/core';
import { afterEach, expect, test } from 'vitest';

import { contentExtensions } from '@/features/logbook/blocks/extensions';
import { linkedEntitiesOf, searchLinkedEntities } from '@/features/logbook/log/linked-entities';

let editor: Editor | null = null;
afterEach(() => editor?.destroy());

const entity = (label: string, type: string, entityId: string) => ({
  type: 'entity',
  attrs: { label, type, entityId },
});
const text = (value: string) => ({ type: 'paragraph', content: [{ type: 'text', text: value }] });

test('lists the entities of a page once each, in reading order, with where their block starts', () => {
  editor = new Editor({
    extensions: contentExtensions,
    content: {
      type: 'doc',
      content: [
        text('one'),
        entity('CA1', 'circuit', 'c-1'),
        text('two'),
        entity('L5 PC', 'morphology', 'm-1'),
        entity('CA1 again', 'circuit', 'c-1'),
      ],
    },
  });
  const found = linkedEntitiesOf(editor.state.doc);
  expect(found.map((item) => [item.label, item.type, item.entityId])).toEqual([
    ['CA1', 'circuit', 'c-1'],
    ['L5 PC', 'morphology', 'm-1'],
  ]);
  for (const item of found) expect(editor.state.doc.nodeAt(item.at)?.type.name).toBe('entity');
});

test('a page without entities lists none, and the search matches the name without case', () => {
  editor = new Editor({
    extensions: contentExtensions,
    content: { type: 'doc', content: [text('only text')] },
  });
  expect(linkedEntitiesOf(editor.state.doc)).toEqual([]);

  const all = [
    { label: 'CA1 microcircuit', type: 'circuit', entityId: 'c-1', at: 0 },
    { label: 'L5 PC', type: 'morphology', entityId: 'm-1', at: 1 },
  ];
  expect(searchLinkedEntities(all, ' ca1 ')).toEqual([all[0]]);
  expect(searchLinkedEntities(all, '')).toBe(all);
});

test('the search matches the name on screen of an entity renamed after it was linked', () => {
  const all = [{ label: 'Old name', type: 'circuit', entityId: 'c-1', at: 0 }];
  const nameOf = () => 'CA1 renamed';
  expect(searchLinkedEntities(all, 'renamed', nameOf)).toEqual(all);
  expect(searchLinkedEntities(all, 'old', nameOf)).toEqual([]);
});
