import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { parseTutorials, TUTORIALS } from '@/features/learn/tutorials/content';

const file = (front: string, body = '') => `---\n${front}\n---\n${body}`;
const VALID = 'video: https://youtu.be/x\nposter: /images/learn/tutorials/a.webp';
const at = (order: number) => `order: ${order}\n${VALID}`;

describe('tutorials content', () => {
  it('bundles every tutorial file, in its order, each with its poster in public/', () => {
    expect(TUTORIALS).toHaveLength(23);
    expect(TUTORIALS[0].slug).toBe('getting-started-with-single-cell-simulation');
    expect(TUTORIALS.at(-1)?.slug).toBe('analyzing-single-cell-campaigns');
    const missing = TUTORIALS.filter((t) => !existsSync(join('public', t.posterImage)));
    expect(missing.map((t) => t.slug)).toEqual([]);
    expect(TUTORIALS.find((t) => t.slug === 'how-to-explore-data')?.category).toBeNull();
  });

  it('names every bad file in one error', () => {
    const parse = () =>
      parseTutorials({
        './videos/a.md': file(`title: A\ncategory: cooking\n${at(1)}`),
        './videos/b.md': file(`category: data\n${at(2)}`),
        './videos/c.md': 'no front matter',
        './videos/d.md': file(`title: D\n${at(3)}`, 'A description.'),
        './videos/e.md': file(`title: E\n${at(4)}`),
        './videos/f.md': file(`title: F\n${at(4)}`),
      });
    expect(parse).toThrow('a.md');
    expect(parse).toThrow('b.md');
    expect(parse).toThrow('c.md: Error: no front matter');
    expect(parse).toThrow('d.md: Error: text under the front matter');
    expect(parse).toThrow('order 4 is in e.md, f.md');
    expect(parse).toThrow('how-to-explore-data.md is missing');
  });
});
