import { readdir, readFile } from 'node:fs/promises';

import { LineCounter, parseDocument } from 'yaml';

import { TargetForm, WALKTHROUGH_ID } from '../constants.ts';
import { SpecSchema } from '../schema.ts';
import { closest, orList, placeOf } from './helpers.ts';
import { SPECS_DIR, specFile } from './paths.ts';

import type { z } from 'zod';
import type { TSpecRead } from '../types.ts';

/** Every key a spec file can use, for the "did you mean" hint on an unknown key. */
const KNOWN_KEYS = [
  ...['title', 'description', 'page', 'sections', 'steps', 'actions'],
  ...['action', 'target', 'value', 'inside', 'number', 'at', 'x', 'y'],
  ...Object.values(TargetForm),
];

/**
 * Lists the walkthroughs that have a spec file.
 *
 * @returns The names of the `.yaml` files in `specs/`, without the extension, sorted.
 * @throws When the `specs/` folder cannot be read.
 */
export async function specIds(): Promise<string[]> {
  const files = await readdir(SPECS_DIR);
  return files
    .filter((f) => f.endsWith('.yaml'))
    .map((f) => f.slice(0, -'.yaml'.length))
    .sort();
}

/** Says what is wrong in one schema issue, in plain words, with a hint for an unknown key. */
function explain(issue: z.core.$ZodIssue): string {
  if (issue.code === 'unrecognized_keys') {
    const hints = issue.keys.flatMap((key) => closest(key, KNOWN_KEYS, 1).map((k) => `"${k}"`));
    const keys = orList(issue.keys.map((k) => `"${k}"`));
    return `unknown ${keys}${hints.length ? `: did you mean ${orList(hints)}?` : ''}`;
  }
  if (issue.code === 'invalid_union')
    return 'must be plain words, or one of: text, area, kind, id, selector';
  if (issue.code === 'invalid_type' && issue.message.includes('received undefined'))
    return 'is missing';
  return issue.message;
}

/**
 * Checks a spec file's text and turns it into a spec. It checks the name, then the YAML syntax,
 * then the schema, and stops at the first of these that fails. Problems come back in `errors`,
 * each with its line when known, such as `line 7, step 2 › action 1 › target: is missing`.
 *
 * @param id - The walkthrough's name, the file name without `.yaml`; it must be lower-case words
 *   with hyphens.
 * @param text - The file's YAML text.
 * @returns The name, the spec when the file is valid, and the list of problems (empty when valid).
 */
export function parseSpec(id: string, text: string): TSpecRead {
  if (!WALKTHROUGH_ID.test(id))
    return {
      id,
      errors: [`the file name must be lower-case words with hyphens, like browse-data.yaml`],
    };
  const lines = new LineCounter();
  const doc = parseDocument(text, { lineCounter: lines });
  if (doc.errors.length)
    return {
      id,
      errors: doc.errors.map(
        (e) => `line ${e.linePos?.[0].line ?? '?'}: ${e.message.split('\n')[0]}`
      ),
    };
  const parsed = SpecSchema.safeParse(doc.toJS());
  if (parsed.success) return { id, spec: parsed.data, errors: [] };
  return {
    id,
    errors: parsed.error.issues.map((issue) => {
      let line: number | undefined;
      for (let n = issue.path.length; n >= 0 && line === undefined; n--) {
        const node = doc.getIn(issue.path.slice(0, n) as (string | number)[], true) as
          | { range?: [number, number, number] }
          | undefined;
        if (node?.range) line = lines.linePos(node.range[0]).line;
      }
      return `${line === undefined ? '' : `line ${line}, `}${placeOf(issue.path)}: ${explain(issue)}`;
    }),
  };
}

/**
 * Reads and checks one spec file, `specs/<id>.yaml`.
 *
 * @param id - The walkthrough's name.
 * @returns The same result as `parseSpec`, or one error when the file cannot be read.
 */
export async function readSpec(id: string): Promise<TSpecRead> {
  const text = await readFile(specFile(id), 'utf8').catch(() => null);
  if (text === null) return { id, errors: [`there is no file specs/${id}.yaml`] };
  return parseSpec(id, text);
}
