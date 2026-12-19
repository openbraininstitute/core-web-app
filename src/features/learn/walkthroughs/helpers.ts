import { match } from 'ts-pattern';

import {
  CAMERA,
  CalloutSide,
  FRAME_TIME,
  HOME_PAGE,
  IMAGE_ROOT,
  TargetForm,
  WalkthroughAction,
} from './constants.ts';

import type {
  TTargetForm,
  TWalkthrough,
  TWalkthroughActionSpec,
  TWalkthroughBox,
  TWalkthroughFrame,
  TWalkthroughSpec,
  TWalkthroughTarget,
} from './types.ts';

/**
 * Reads a spec's target as one `{ form, value }` pair, so callers can match on the form.
 * Plain words become the `text` form; an object gives its first defined key.
 *
 * @param target - The `target:` of an action: plain words, or an object with one form key.
 * @returns The form (a `TargetForm` value) and its value. An object with no defined key gives
 *   `{ form: 'text', value: '' }`.
 * @example
 * targetOf('Mouse'); // { form: 'text', value: 'Mouse' }
 * targetOf({ area: 'Filters' }); // { form: 'area', value: 'Filters' }
 */
export function targetOf(target: TWalkthroughTarget): TTargetForm {
  if (typeof target === 'string') return { form: TargetForm.Text, value: target };
  const [form, value] = Object.entries(target).find(([, v]) => v !== undefined) ?? [
    TargetForm.Text,
    '',
  ];
  return { form, value } as TTargetForm;
}

/**
 * Names a target in words, for a callout's default text and for the generator's error messages.
 *
 * @param target - The `target:` of an action.
 * @returns A short phrase that fits in a sentence, such as `"Mouse"` or `the "Filters" area`.
 * @throws NonExhaustiveError (ts-pattern) when the target's form is not in `TargetForm`.
 * @example
 * describeTarget('Mouse'); // '"Mouse"'
 * describeTarget({ area: 'Filters' }); // 'the "Filters" area'
 * describeTarget({ kind: 'table' }); // 'the table'
 * describeTarget({ id: 'save' }); // 'the element with id "save"'
 * describeTarget({ selector: '.grid' }); // '`.grid`'
 */
export function describeTarget(target: TWalkthroughTarget): string {
  const { form, value } = targetOf(target);
  return match(form)
    .with(TargetForm.Text, () => `"${value}"`)
    .with(TargetForm.Area, () => `the "${value}" area`)
    .with(TargetForm.Kind, () => `the ${value}`)
    .with(TargetForm.Id, () => `the element with id "${value}"`)
    .with(TargetForm.Selector, () => `\`${value}\``)
    .exhaustive();
}

/**
 * Takes the first line of some Markdown and strips its marks, for a label or a menu entry.
 * Removes a leading heading, list or quote mark, keeps the text of links and images, and drops
 * bold, italic, code and strike marks.
 *
 * @param markdown - Markdown text, one line or more.
 * @returns The first non-blank line as plain text, trimmed.
 * @example
 * plainFirstLine('## Pick **a** [species](https://x.org)\nmore'); // 'Pick a species'
 */
export function plainFirstLine(markdown: string): string {
  const line = markdown.trim().split('\n')[0] ?? '';
  return line
    .replace(/^\s*(?:#{1,6}\s+|[-*+]\s+|\d+[.)]\s+|>\s*)/, '')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__|\*|_|`|~~)/g, '')
    .trim();
}

/**
 * The one line that names an action in the player and the PDF.
 * Uses the action's `title`, else the first line of its `description`, else a sentence built from
 * the action and its target.
 *
 * @param action - One action of a spec.
 * @returns A short label in plain text.
 * @throws NonExhaustiveError (ts-pattern) when the action, or its target's form, is not a known one.
 * @example
 * actionLabel({ action: 'click', target: 'Mouse' }); // 'Click "Mouse".'
 * actionLabel({ action: 'choose', target: { area: 'Species' }, value: 'Rat' });
 * // 'Choose Rat in the "Species" area.'
 */
export function actionLabel(action: TWalkthroughActionSpec): string {
  if (action.title) return action.title;
  if (action.description) return plainFirstLine(action.description);
  const what = describeTarget(action.target);
  const value = action.value === undefined ? '' : String(action.value);
  return match(action.action)
    .with(WalkthroughAction.Click, () => `Click ${what}.`)
    .with(WalkthroughAction.Type, () => `Type ${value} in ${what}.`)
    .with(WalkthroughAction.Choose, () => `Choose ${value} in ${what}.`)
    .with(WalkthroughAction.Point, () => `Find ${what}.`)
    .with(WalkthroughAction.Highlight, () => `Look at ${what}.`)
    .exhaustive();
}

/**
 * Flattens a walkthrough's steps into the frames the player shows, one per action.
 * Each frame joins the action from the spec with its mark from the manifest (screenshot index, box, corner radius).
 *
 * @param walkthrough - A generated walkthrough manifest.
 * @returns The frames in play order, each with its `step` index, its `index` inside the step and its
 *   `label` (from `actionLabel`).
 * @throws TypeError when `walkthrough.marks` has no entry for a step of the spec.
 */
export function walkthroughFrames(walkthrough: TWalkthrough): TWalkthroughFrame[] {
  return walkthrough.spec.steps.flatMap((step, s) =>
    step.actions.map((action, a) => ({
      ...action,
      ...walkthrough.marks[s][a],
      step: s,
      index: a,
      label: actionLabel(action),
    }))
  );
}

/**
 * A step's title, or "Step n" when the step has none or does not exist.
 *
 * @param spec - The walkthrough spec.
 * @param step - The step's index, from 0.
 * @returns The title to show for the step.
 * @example
 * stepTitle({ ...spec, steps: [{ title: 'Open', actions }] }, 1); // 'Step 2'
 */
export const stepTitle = (spec: TWalkthroughSpec, step: number) =>
  spec.steps[step]?.title ?? `Step ${step + 1}`;

/**
 * The project sections where the toolbar recommends this walkthrough.
 * Uses the spec's `sections`, else the first part of its `page`.
 *
 * @param spec - The walkthrough spec.
 * @returns Section names; empty when `page` is an absolute path (starts with `/`) and no
 *   `sections` are given.
 * @example
 * walkthroughSections({ ...spec, page: 'data/morphology?x=1' }); // ['data']
 */
export function walkthroughSections(spec: TWalkthroughSpec): readonly string[] {
  if (spec.sections) return spec.sections;
  if (spec.page.startsWith('/')) return [];
  return [spec.page.split(/[/?#]/)[0]];
}

/**
 * A fingerprint of what decides the screenshots: the page and every action without its `title`
 * and `description`. The CLI compares it with the manifest's: when it differs, the screenshots must
 * be taken again; when it is the same, changed words go in without a browser.
 *
 * @param spec - The walkthrough spec.
 * @returns A JSON string; two specs that give the same screenshots give the same string.
 */
export function shapeOf(spec: TWalkthroughSpec): string {
  return JSON.stringify({
    page: spec.page,
    steps: spec.steps.map((step) =>
      step.actions.map(({ title: _t, description: _d, ...rest }) => rest)
    ),
  });
}

/**
 * The address of a spec's `page`, used by the "Try it" link and by the generator.
 *
 * @param page - A page inside the project (such as `data`), `home`, or an absolute path.
 * @param projectBase - The project's path, such as `/app/virtual-lab/<lab>/<project>`.
 * @returns An absolute path as is, the project's path for `home`, else the page under the project.
 * @example
 * pageHref('data', '/app/virtual-lab/l/p'); // '/app/virtual-lab/l/p/data'
 * pageHref('home', '/app/virtual-lab/l/p'); // '/app/virtual-lab/l/p'
 * pageHref('/app/virtual-lab', '/x'); // '/app/virtual-lab'
 */
export function pageHref(page: string, projectBase: string): string {
  if (page.startsWith('/')) return page;
  return page === HOME_PAGE ? projectBase : `${projectBase}/${page}`;
}

/**
 * Turns words into a kebab-case name: lower case, every run of other characters becomes one `-`.
 * The generator uses it to find a target by test id.
 *
 * @param words - Any text.
 * @returns The kebab-case name, with no `-` at either end.
 * @example
 * kebab(' Data table! '); // 'data-table'
 */
export const kebab = (words: string) =>
  words
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/**
 * The public URL of a walkthrough's screenshot. The hash in `?v=` makes the browser load a new
 * file when its content changes.
 *
 * @param id - The walkthrough's id (its spec's file name).
 * @param file - The screenshot's file name.
 * @param hash - A hash of the file's bytes.
 * @returns A path under `IMAGE_ROOT`.
 * @example
 * imageUrl('browse-data', '01.avif', 'a1b2'); // '/images/learn/walkthroughs/browse-data/01.avif?v=a1b2'
 */
export const imageUrl = (id: string, file: string, hash: string) =>
  `${IMAGE_ROOT}/${id}/${file}?v=${hash}`;

/**
 * Writes `value` as a CSS percentage of `of`, with no rounding.
 *
 * @param value - The part.
 * @param of - The whole.
 * @returns A CSS percentage string.
 * @example
 * pct(1, 4); // '25%'
 * pct(1, 3); // '33.333333333333336%'
 */
export const pct = (value: number, of: number) => `${(100 * value) / of}%`;

/**
 * Grows a box by `by` on each side and cuts it to the screenshot's edges, so the mark has room
 * around the element.
 *
 * @param box - The element's box, screenshot px.
 * @param shot - The screenshot's size, px.
 * @param by - How much to add on each side, screenshot px.
 * @returns The grown box, screenshot px.
 * @example
 * padBox({ x: 2, y: 10, w: 50, h: 20 }, { w: 1000, h: 500 }, 6); // { x: 0, y: 4, w: 58, h: 32 }
 */
export function padBox(
  box: TWalkthroughBox,
  shot: TWalkthrough['shot'],
  by: number
): TWalkthroughBox {
  const x = Math.max(0, box.x - by);
  const y = Math.max(0, box.y - by);
  return {
    x,
    y,
    w: Math.min(shot.w, box.x + box.w + by) - x,
    h: Math.min(shot.h, box.y + box.h + by) - y,
  };
}

/**
 * How long a frame stays when playing: a base time plus a time per character of its title and
 * description, up to a cap (all in `FRAME_TIME`).
 *
 * @param frame - The frame, or anything with its `title` and `description`.
 * @returns The time, ms.
 * @example
 * frameTime({ title: 'Click Mouse' }); // 2985
 * frameTime({}); // 2600
 * frameTime({ description: 'x'.repeat(500) }); // 9000
 */
export function frameTime(frame: Pick<TWalkthroughFrame, 'title' | 'description'>): number {
  const chars = (frame.title?.length ?? 0) + (frame.description?.length ?? 0);
  return Math.min(FRAME_TIME.base + chars * FRAME_TIME.perChar, FRAME_TIME.most);
}

/**
 * Where the stage's camera zooms for a box. A box that covers more than `CAMERA.bigShare` of the
 * screenshot gets no zoom.
 *
 * @param box - The marked box, screenshot px.
 * @param shot - The screenshot's size, px.
 * @returns `zoom`, the scale factor (1 or `CAMERA.zoom`), and `x`, `y`, the box's centre as shares
 *   of the screenshot (0–1), the point the camera zooms into.
 * @example
 * cameraOf({ x: 100, y: 100, w: 100, h: 50 }, { w: 1000, h: 500 }); // { zoom: 1.08, x: 0.15, y: 0.25 }
 */
export function cameraOf(box: TWalkthroughBox, shot: TWalkthrough['shot']) {
  const big = (box.w * box.h) / (shot.w * shot.h) > CAMERA.bigShare;
  return {
    zoom: big ? 1 : CAMERA.zoom,
    x: (box.x + box.w / 2) / shot.w,
    y: (box.y + box.h / 2) / shot.h,
  };
}

/**
 * Where a box shows on the stage once the camera has zoomed (see `cameraOf`). The stage uses it
 * to place the callout.
 *
 * @param box - The marked box, screenshot px.
 * @param shot - The screenshot's size, px.
 * @returns The box's `x`, `y`, `w`, `h` as shares of the stage (0–1).
 */
export function seenBox(box: TWalkthroughBox, shot: TWalkthrough['shot']) {
  const cam = cameraOf(box, shot);
  const at = (value: number, origin: number) => origin + (value - origin) * cam.zoom;
  const x = at(box.x / shot.w, cam.x);
  const y = at(box.y / shot.h, cam.y);
  return { x, y, w: (box.w / shot.w) * cam.zoom, h: (box.h / shot.h) * cam.zoom };
}

/**
 * The CSS mask for the stage's glass layer: it covers the whole stage and leaves a hole over the
 * box, so the box stays clear. The hole is an SVG rounded rectangle cut out with `exclude`.
 *
 * @param box - The box to keep clear, screenshot px.
 * @param shot - The screenshot's size, px.
 * @param radius - The hole's corner radius, screenshot px; capped at half the box's width and
 *   height. Defaults to 0.
 * @returns React style properties: `maskImage`, `maskRepeat`, `maskSize`, `maskPosition` and
 *   `maskComposite`.
 */
export function glassMask(box: TWalkthroughBox, shot: TWalkthrough['shot'], radius = 0) {
  const w = box.w / shot.w;
  const h = box.h / shot.h;
  const at = (start: number, size: number) => (size >= 1 ? 0 : (100 * start) / (1 - size));
  const r = Math.max(0, Math.min(radius, box.w / 2, box.h / 2));
  const hole = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${box.w} ${box.h}' preserveAspectRatio='none'><rect width='${box.w}' height='${box.h}' rx='${r}'/></svg>`;
  return {
    maskImage: `linear-gradient(#000 0 0), url("data:image/svg+xml,${encodeURIComponent(hole)}")`,
    maskRepeat: 'no-repeat',
    maskSize: `100% 100%, ${w * 100}% ${h * 100}%`,
    maskPosition: `0 0, ${at(box.x / shot.w, w)}% ${at(box.y / shot.h, h)}%`,
    maskComposite: 'exclude',
  } as const;
}

/**
 * Picks the side of the box for the callout: right or left when the callout fits there with a
 * 0.03 gap, else below or above, whichever has more room (below on a tie).
 *
 * @param seen - The box as seen on the stage, shares of the stage (from `seenBox`).
 * @param width - The callout's width, share of the stage.
 * @returns A `CalloutSide` value.
 * @example
 * calloutSide({ x: 0.05, y: 0.1, w: 0.1, h: 0.05 }, 0.32); // 'right'
 */
export function calloutSide(seen: { x: number; y: number; w: number; h: number }, width: number) {
  const room = {
    right: 1 - seen.x - seen.w,
    left: seen.x,
    below: 1 - seen.y - seen.h,
    above: seen.y,
  };
  return match(room)
    .when(
      (r) => r.right >= width + 0.03,
      () => CalloutSide.Right
    )
    .when(
      (r) => r.left >= width + 0.03,
      () => CalloutSide.Left
    )
    .when(
      (r) => r.below >= r.above,
      () => CalloutSide.Below
    )
    .otherwise(() => CalloutSide.Above);
}
