import { match } from 'ts-pattern';

import { TARGET_KIND_SELECTOR, TargetForm } from '../constants.ts';
import { describeTarget, kebab, targetOf } from '../helpers.ts';
import { closest, orList } from './helpers.ts';

import type { Locator, Page } from 'playwright';
import type { TTargetForm, TTargetScope, TTargetWay, TWalkthroughActionSpec } from '../types.ts';

/**
 * A target the generator cannot use: it finds no element, several, or one outside the window. Its message
 * is written for the spec author, so the generator prints the message alone, without the error's name.
 */
export class TargetError extends Error {}

/** ARIA roles a user clicks; a words target may name one of them by the text it shows. */
const CLICKABLE = [
  ...['button', 'link', 'tab', 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'option'],
  ...['checkbox', 'radio', 'switch', 'treeitem', 'combobox'],
] as const;
/** ARIA roles a words target may name by their accessible name. */
const ROLES = [
  ...CLICKABLE,
  ...['textbox', 'searchbox', 'spinbutton', 'slider', 'row', 'gridcell', 'columnheader'],
] as const;

const quoted = (value: string) => JSON.stringify(value);

/** CSS that matches `css` only where no ancestor matches it too. */
const outermost = (css: string) => `:is(${css}):not(:is(${css}) *)`;

/** The lookups for a target form, most exact first; `area` has none, as `findArea` handles it. */
function ways(target: TTargetForm): TTargetWay[] {
  return match(target)
    .with({ form: TargetForm.Text }, ({ value }) => [
      {
        what: 'a button, link, tab or field named',
        find: (s: TTargetScope) =>
          ROLES.map((role) => s.getByRole(role, { name: value, exact: true })).reduce((a, b) =>
            a.or(b)
          ),
      },
      {
        what: 'a button or link showing',
        find: (s: TTargetScope, page: Page) =>
          CLICKABLE.map((role) =>
            s.getByRole(role).filter({ has: page.getByText(value, { exact: true }) })
          ).reduce((a, b) => a.or(b)),
      },
      { what: 'a field labelled', find: (s: TTargetScope) => s.getByLabel(value, { exact: true }) },
      {
        what: 'a field showing',
        find: (s: TTargetScope) => s.getByPlaceholder(value, { exact: true }),
      },
      {
        what: 'an element labelled',
        find: (s: TTargetScope) => s.locator(`[aria-label=${quoted(value)}]`),
      },
      { what: 'the test id', find: (s: TTargetScope) => s.getByTestId(kebab(value)) },
      { what: 'the text', find: (s: TTargetScope) => s.getByText(value, { exact: true }) },
    ])
    .with({ form: TargetForm.Kind }, ({ value }) => [
      { what: 'a', find: (s: TTargetScope) => s.locator(outermost(TARGET_KIND_SELECTOR[value])) },
    ])
    .with({ form: TargetForm.Id }, ({ value }) => [
      {
        what: 'the id',
        find: (s: TTargetScope) =>
          s.locator(`[data-testid=${quoted(value)}], [id=${quoted(value)}]`),
      },
    ])
    .with({ form: TargetForm.Selector }, ({ value }) => [
      { what: 'the selector', find: (s: TTargetScope) => s.locator(value) },
    ])
    .with({ form: TargetForm.Area }, () => [])
    .exhaustive();
}

/** Up to five matches as `role "text" at x,y`, for an error message. */
function describeAll(locator: Locator): Promise<string[]> {
  return locator.evaluateAll((els) =>
    els.slice(0, 5).map((el) => {
      const role = el.getAttribute('role') ?? el.tagName.toLowerCase();
      const text = (el.getAttribute('aria-label') ?? (el as HTMLElement).innerText ?? '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 40);
      const { top, left } = el.getBoundingClientRect();
      return `${role}${text ? ` "${text}"` : ''} at ${Math.round(left)},${Math.round(top)}`;
    })
  );
}

/** The visible words, placeholders and test ids on the page, to suggest close names. */
function pageNames(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const names = new Set<string>();
    const all = document.querySelectorAll(
      'button, a, [role], label, legend, th, h1, h2, h3, h4, h5, h6, input, textarea, [aria-label], [data-testid]'
    );
    for (const el of all) {
      const box = el.getBoundingClientRect();
      if (!box.width || !box.height) continue;
      const text = (el.getAttribute('aria-label') ?? (el as HTMLElement).innerText ?? '')
        .replace(/\s+/g, ' ')
        .trim();
      for (const name of [text, el.getAttribute('placeholder'), el.getAttribute('data-testid')])
        if (name && name.length <= 60) names.add(name);
    }
    return [...names];
  });
}

/** The panel or section titled `title`: the largest box around the title that starts with it, holds no rival heading and covers under 85% of the window. */
async function findArea(
  page: Page,
  scope: TTargetScope,
  title: string,
  timeout: number
): Promise<Locator> {
  const token = `${Date.now()}${Math.round(Math.random() * 1e6)}`;
  const root = scope === page ? page.locator('body') : (scope as Locator);
  const end = Date.now() + timeout;
  const look = () =>
    root.evaluate(
      (within, { title, token }) => {
        const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
        const want = norm(title);
        const shown = (el: Element) => {
          const box = el.getBoundingClientRect();
          return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== 'hidden';
        };
        const titles = [...within.querySelectorAll('*')].filter(
          (el) =>
            norm(el.textContent) === want &&
            shown(el) &&
            ![...el.children].some((child) => norm(child.textContent) === want)
        );
        if (titles.length !== 1) return titles.length;
        const [head] = titles;
        const levelOf = (el: Element) => {
          const h = /^H([1-6])$/.exec(el.tagName);
          if (h) return Number(h[1]);
          if (el.getAttribute('role') === 'heading')
            return Number(el.getAttribute('aria-level') ?? 2);
          return el.tagName === 'LEGEND' ? 6 : 7;
        };
        const level = levelOf(head);
        const screen = window.innerWidth * window.innerHeight;
        let area: Element = head;
        for (let up = head.parentElement; up && up !== document.body; up = up.parentElement) {
          if (!norm((up as HTMLElement).innerText).startsWith(want)) break;
          const rival = [
            ...up.querySelectorAll('h1, h2, h3, h4, h5, h6, [role="heading"], legend'),
          ].some((h) => !h.contains(head) && !head.contains(h) && levelOf(h) <= level);
          if (rival) break;
          const box = up.getBoundingClientRect();
          if (box.width * box.height > 0.85 * screen) break;
          area = up;
          if (up === within) break;
        }
        area.setAttribute('data-walkthrough-area', token);
        return 1;
      },
      { title, token }
    );
  let found = await look();
  while (found === 0 && Date.now() < end) {
    await page.waitForTimeout(250);
    found = await look();
  }
  if (found === 0) {
    const like = closest(title, await pageNames(page));
    throw new TargetError(
      `no title "${title}" on the page.${like.length ? ` Closest: ${orList(like.map(quoted))}.` : ''}`
    );
  }
  if (found > 1)
    throw new TargetError(
      `"${title}" is written ${found} times on the page: put "inside:" a larger area's title, or use another form of target.`
    );
  return page.locator(`[data-walkthrough-area="${token}"]`);
}

/**
 * Finds the one element that a spec action's `target` names, for the generator and the picker.
 * It tries the lookups of the target's form in order (for words: accessible name, a button showing the
 * words, label, placeholder, `aria-label`, test id, text). The first lookup that finds a visible element
 * decides. When it finds several nested in one another, the innermost wins. It tries again every 250 ms
 * until `timeout`. An `area` target and the `inside` area also wait up to `timeout` for their title.
 * @param page - The page to search.
 * @param action - The parts of the spec action that pick the element.
 * @param action.target - The target, in any form of `TargetForm`.
 * @param action.inside - The title of an area to search in, instead of the whole page.
 * @param action.number - Takes this match (from 1) when several match.
 * @param timeout - How long to keep trying when nothing matches, ms.
 * @returns A locator for exactly one element.
 * @throws TargetError when nothing matches before `timeout`; for words, the message lists close names on the page.
 * @throws TargetError when several elements match side by side and `number` is not given, or `number` is larger than the count.
 * @throws TargetError when the title of an `area` target or of `inside` is not on the page, or is there more than once.
 * @throws When a Playwright call fails, for example because the page closed.
 */
export async function findTarget(
  page: Page,
  action: Pick<TWalkthroughActionSpec, 'target' | 'inside' | 'number'>,
  timeout = 20_000
): Promise<Locator> {
  const scope: TTargetScope = action.inside
    ? await findArea(page, page, action.inside, timeout)
    : page;
  const target = targetOf(action.target);
  if (target.form === TargetForm.Area) return findArea(page, scope, target.value, timeout);
  const end = Date.now() + timeout;
  for (;;) {
    for (const way of ways(target)) {
      const all = way.find(scope, page).filter({ visible: true });
      const count = await all.count();
      if (count === 0) continue;
      if (action.number !== undefined) {
        if (count >= action.number) return all.nth(action.number - 1);
        throw new TargetError(
          `"number: ${action.number}" but only ${count} match ${describeTarget(action.target)}.`
        );
      }
      if (count === 1) return all;
      const inner = await all.evaluateAll((els) => {
        const deepest = els.find((el) => !els.some((other) => other !== el && el.contains(other)));
        return deepest && els.every((el) => el.contains(deepest)) ? els.indexOf(deepest) : -1;
      });
      if (inner >= 0) return all.nth(inner);
      throw new TargetError(
        `${count} things match ${describeTarget(action.target)} (${way.what}): ${(await describeAll(all)).join('; ')}. Add "inside: <title of the area it is in>" or "number: 2" to pick one.`
      );
    }
    if (Date.now() > end) break;
    await page.waitForTimeout(250);
  }
  const like = target.form === TargetForm.Text ? closest(target.value, await pageNames(page)) : [];
  throw new TargetError(
    `nothing on the page matches ${describeTarget(action.target)}.${like.length ? ` Closest: ${orList(like.map(quoted))}.` : ''}`
  );
}
