// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { closest, placeOf } from '@/features/learn/walkthroughs/generator/helpers';
import { parseSpec, specIds } from '@/features/learn/walkthroughs/generator/specs';

const SPECS = join(process.cwd(), 'src/features/learn/walkthroughs/specs');

const spec = (body: string) => `title: A walkthrough\npage: data\nsteps:\n${body}`;

describe('walkthrough files', () => {
  it('every file in specs/ is valid', async () => {
    const ids = await specIds();
    expect(ids).toEqual(expect.arrayContaining(['browse-data', 'start-a-workflow']));
    for (const id of ids) {
      expect(parseSpec(id, readFileSync(join(SPECS, `${id}.yaml`), 'utf8')).errors).toEqual([]);
    }
  });

  it('takes plain words, any target form, and no callout at all', () => {
    const read = parseSpec(
      'ok',
      spec(`  - actions:
      - action: click
        target: Mouse
      - action: highlight
        target: { area: Filters }
        description: |
          **Any** Markdown, with a [link](https://example.org).
      - action: type
        target: { id: name-field }
        value: 12
`)
    );
    expect(read.errors).toEqual([]);
    expect(read.spec?.steps[0].actions).toHaveLength(3);
  });

  it('names each problem with its line and place, and suggests the key meant', () => {
    const { errors } = parseSpec(
      'bad',
      spec(`  - titel: First
    actions:
      - action: clik
        target: { area: A, id: b }
`)
    );
    expect(errors).toContain('line 4, step 1: unknown "titel": did you mean "title"?');
    expect(errors.some((e) => e.startsWith('line 6, step 1 › action 1 › action:'))).toBe(true);
    expect(errors).toContain(
      'line 7, step 1 › action 1 › target: takes exactly one of: text, area, kind, id, selector'
    );
  });

  it('asks for a value where one is typed or picked, and for none elsewhere', () => {
    const { errors } = parseSpec(
      'values',
      spec(`  - actions:
      - action: type
        target: Name
      - action: point
        target: Generate
        value: 3
`)
    );
    expect(errors).toEqual([
      expect.stringContaining('action 1 › value: is needed for "type"'),
      expect.stringContaining('action 2 › value: is only for "type" and "choose"'),
    ]);
  });

  it('says what is missing, and refuses a file name that is not an id', () => {
    expect(parseSpec('x', 'page: data\nsteps: []\n').errors).toEqual([
      'line 1, title: is missing',
      expect.stringContaining('steps: needs at least one step'),
    ]);
    expect(parseSpec('Browse_Data', spec('')).errors[0]).toMatch(/lower-case words with hyphens/);
  });

  it('refuses titles too long for the PDF heading', () => {
    const { errors } = parseSpec(
      'long',
      `title: ${'w'.repeat(61)}\npage: data\nsteps:\n  - title: ${'s'.repeat(41)}\n    actions:\n      - action: click\n        target: Data\n`
    );
    expect(errors).toEqual([
      expect.stringContaining('title: is too long: at most 60 characters'),
      expect.stringContaining('step 1 › title: is too long: at most 40 characters'),
    ]);
  });

  it('reports a broken YAML file by its line', () => {
    expect(parseSpec('x', 'title: [unclosed\n').errors[0]).toMatch(/^line \d+: /);
  });
});

describe('message helpers', () => {
  it('finds the names most like a misspelt one', () => {
    expect(closest('Moose', ['Mouse', 'Rat', 'Human', 'House'])).toEqual(['Mouse', 'House']);
    expect(closest('xyz', ['Mouse'])).toEqual([]);
  });

  it('writes a path as steps and actions, counted from 1', () => {
    expect(placeOf(['steps', 2, 'actions', 0, 'target'])).toBe('step 3 › action 1 › target');
    expect(placeOf([])).toBe('the file');
  });
});
