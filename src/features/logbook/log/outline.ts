import type { Node as PmNode } from '@tiptap/pm/model';
import type { IOutlineHeading, IOutlineNode } from '@/features/logbook/types';

/** Top-level headings only: a heading inside a callout is not a section. */
export function headingsOf(doc: PmNode): IOutlineHeading[] {
  const found: IOutlineHeading[] = [];
  doc.forEach((node, at) => {
    if (node.type.name !== 'heading') return;
    const id: unknown = node.attrs['id'];
    found.push({
      key: typeof id === 'string' ? id : String(found.length),
      level: Number(node.attrs['level']),
      text: node.textContent.trim(),
      at,
    });
  });
  return found;
}

/** Same sections, positions aside: typing moves every position, and the outline need not render for it. */
export const sameHeadings = (
  a: readonly IOutlineHeading[],
  b: readonly IOutlineHeading[] | null
): boolean =>
  b !== null &&
  a.length === b.length &&
  a.every(
    (heading, i) =>
      heading.key === b[i]?.key && heading.level === b[i]?.level && heading.text === b[i]?.text
  );

/** The section the cursor is in: the last heading at or before it. */
export const sectionAt = (headings: readonly IOutlineHeading[], pos: number): string | null =>
  headings.findLast((heading) => heading.at <= pos)?.key ?? null;

/** The headings as a tree: a heading holds the deeper ones after it, up to the next of its level or above. */
export function outlineTreeOf(headings: readonly IOutlineHeading[]): IOutlineNode[] {
  const top: IOutlineNode[] = [];
  const parents: IOutlineNode[] = [];
  for (const heading of headings) {
    while ((parents.at(-1)?.heading.level ?? 0) >= heading.level) parents.pop();
    const node: IOutlineNode = { heading, children: [] };
    (parents.at(-1)?.children ?? top).push(node);
    parents.push(node);
  }
  return top;
}
