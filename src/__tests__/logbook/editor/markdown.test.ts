import { Editor } from '@tiptap/core';
import { isEqual } from 'es-toolkit';
import { describe, expect, it } from 'vitest';

import { withViews } from '@/features/logbook/editor/extensions';
import { Markdown } from '@/features/logbook/editor/markdown';

const TEXT = '# Log\n\n::entity[CA1]{type=circuit id=c-1}';

/** Opens a page and closes it: the blocks it read, and how many rules its reader had. */
function visit() {
  const editor = new Editor({
    extensions: [...withViews(), Markdown],
    content: TEXT,
    contentType: 'markdown',
  });
  const { block = [], inline = [] } = editor.markdown?.instance.defaults.extensions ?? {};
  const types = (editor.getJSON().content ?? []).map(({ type }) => type);
  editor.destroy();
  return { types, rules: block.length + inline.length };
}

describe('Markdown', () => {
  it('has as many rules to try in the tenth editor as in the first', () => {
    const [first, ...others] = Array.from({ length: 10 }, visit);
    expect(first.types).toEqual(['heading', 'entity']);
    expect(first.rules).toBeGreaterThan(0);
    expect(others.every((other) => isEqual(other, first))).toBe(true);
  });
});
