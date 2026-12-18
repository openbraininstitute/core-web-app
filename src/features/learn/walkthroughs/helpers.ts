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

/** The target's one form; plain words become `text`. */
export function targetOf(target: TWalkthroughTarget): TTargetForm {
  if (typeof target === 'string') return { form: TargetForm.Text, value: target };
  const [form, value] = Object.entries(target).find(([, v]) => v !== undefined) ?? [
    TargetForm.Text,
    '',
  ];
  return { form, value } as TTargetForm;
}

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

/** The first line of some Markdown as plain text, for a label. */
export function plainFirstLine(markdown: string): string {
  const line = markdown.trim().split('\n')[0] ?? '';
  return line
    .replace(/^\s*(?:#{1,6}\s+|[-*+]\s+|\d+[.)]\s+|>\s*)/, '')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__|\*|_|`|~~)/g, '')
    .trim();
}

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

export const stepTitle = (spec: TWalkthroughSpec, step: number) =>
  spec.steps[step]?.title ?? `Step ${step + 1}`;

export function walkthroughSections(spec: TWalkthroughSpec): readonly string[] {
  if (spec.sections) return spec.sections;
  if (spec.page.startsWith('/')) return [];
  return [spec.page.split(/[/?#]/)[0]];
}

/** What decides the screenshots: the page and every action but its words. A change means a new run. */
export function shapeOf(spec: TWalkthroughSpec): string {
  return JSON.stringify({
    page: spec.page,
    steps: spec.steps.map((step) =>
      step.actions.map(({ title: _t, description: _d, ...rest }) => rest)
    ),
  });
}

export function pageHref(page: string, projectBase: string): string {
  if (page.startsWith('/')) return page;
  return page === HOME_PAGE ? projectBase : `${projectBase}/${page}`;
}

export const kebab = (words: string) =>
  words
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export const imageUrl = (id: string, file: string, hash: string) =>
  `${IMAGE_ROOT}/${id}/${file}?v=${hash}`;

/** `value` as a CSS percentage of `of`. */
export const pct = (value: number, of: number) => `${(100 * value) / of}%`;

/** A box grown by `by` px on each side, kept on the shot. */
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

/** How long a frame is shown when playing, ms. */
export function frameTime(frame: Pick<TWalkthroughFrame, 'title' | 'description'>): number {
  const chars = (frame.title?.length ?? 0) + (frame.description?.length ?? 0);
  return Math.min(FRAME_TIME.base + chars * FRAME_TIME.perChar, FRAME_TIME.most);
}

/** The camera's zoom and the point it zooms into, as shares of the shot. */
export function cameraOf(box: TWalkthroughBox, shot: TWalkthrough['shot']) {
  const big = (box.w * box.h) / (shot.w * shot.h) > CAMERA.bigShare;
  return {
    zoom: big ? 1 : CAMERA.zoom,
    x: (box.x + box.w / 2) / shot.w,
    y: (box.y + box.h / 2) / shot.h,
  };
}

/** Where a box is seen once the camera zoomed, as shares of the stage. */
export function seenBox(box: TWalkthroughBox, shot: TWalkthrough['shot']) {
  const cam = cameraOf(box, shot);
  const at = (value: number, origin: number) => origin + (value - origin) * cam.zoom;
  const x = at(box.x / shot.w, cam.x);
  const y = at(box.y / shot.h, cam.y);
  return { x, y, w: (box.w / shot.w) * cam.zoom, h: (box.h / shot.h) * cam.zoom };
}

/** The glass's CSS mask: the whole stage but the box, its corners rounded by `radius` (screenshot px). */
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

/** Right or left when the callout fits there, else below or above, whichever has more room. */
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
