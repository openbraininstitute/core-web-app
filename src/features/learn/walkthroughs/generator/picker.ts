import { stringify } from 'yaml';

import { TARGET_KIND_SELECTOR, TargetForm } from '../constants.ts';
import { findTarget } from './targets.ts';

import type { BrowserContext, Page } from 'playwright';
import type { TWalkthroughTarget } from '../types.ts';

/** The attribute the overlay puts on the picked element. */
const PICKED = 'data-walkthrough-picked';

/** Runs in the page: adds the Pick button, the outline and the tip, and reports a pick to `__walkthroughPicked`. */
function pickerOverlay() {
  const w = window as unknown as Record<string, unknown>;
  if (w.__walkthroughPicker) return;
  w.__walkthroughPicker = true;
  const start = () => {
    const layer = 'position:fixed;z-index:2147483647;font:13px/1.4 system-ui,sans-serif;';
    const button = document.createElement('button');
    button.textContent = 'Pick an element';
    button.style.cssText = `${layer}left:12px;bottom:12px;padding:8px 14px;border-radius:999px;border:0;background:var(--color-primary-9);color:var(--color-white);cursor:pointer;box-shadow:0 6px 16px color-mix(in srgb,var(--color-primary-10) 25%,transparent)`;
    const outline = document.createElement('div');
    outline.style.cssText = `${layer}pointer-events:none;border:2px solid var(--color-secondary-2);background:color-mix(in srgb,var(--color-secondary-2) 12%,transparent);border-radius:4px;display:none`;
    const tip = document.createElement('div');
    tip.style.cssText = `${layer}left:12px;bottom:56px;max-width:460px;padding:8px 12px;border-radius:10px;background:var(--color-white);color:var(--color-primary-9);box-shadow:0 6px 16px color-mix(in srgb,var(--color-primary-10) 25%,transparent);white-space:pre-wrap;display:none`;
    document.body.append(button, outline, tip);

    let on = false;
    let current: Element | null = null;
    const trail: Element[] = [];
    const say = (text: string) => {
      tip.textContent = text;
      tip.style.display = text ? 'block' : 'none';
    };
    const show = (el: Element) => {
      current = el;
      const box = el.getBoundingClientRect();
      Object.assign(outline.style, {
        display: 'block',
        left: `${box.left}px`,
        top: `${box.top}px`,
        width: `${box.width}px`,
        height: `${box.height}px`,
      });
      const text = ((el as HTMLElement).innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 50);
      say(
        `${el.tagName.toLowerCase()}${text ? `: ${text}` : ''}\n↑ larger · ↓ smaller · click or Enter to pick · Esc to stop`
      );
    };
    const stop = () => {
      on = false;
      outline.style.display = 'none';
      button.textContent = 'Pick an element';
    };
    const pick = () => {
      if (!current) return;
      for (const old of document.querySelectorAll('[data-walkthrough-picked]'))
        old.removeAttribute('data-walkthrough-picked');
      current.setAttribute('data-walkthrough-picked', '');
      stop();
      say('Finding the best target…');
      (w.__walkthroughPicked as () => void)();
    };
    w.__walkthroughSay = say;
    const mine = (target: EventTarget | null) =>
      target instanceof Node && (button.contains(target) || tip.contains(target));

    button.addEventListener('click', (e) => {
      e.stopPropagation();
      if (on) return stop();
      on = true;
      button.textContent = 'Stop picking';
      say('Move the mouse over what you want to point at.');
    });
    document.addEventListener(
      'mousemove',
      (e) => {
        if (!on) return;
        const el = document.elementFromPoint(e.clientX, e.clientY);
        if (!el || mine(el) || el === current) return;
        trail.length = 0;
        show(el);
      },
      true
    );
    for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup'])
      document.addEventListener(
        type,
        (e) => {
          if (on && !mine(e.target)) {
            e.preventDefault();
            e.stopPropagation();
          }
        },
        true
      );
    document.addEventListener(
      'click',
      (e) => {
        if (!on || mine(e.target)) return;
        e.preventDefault();
        e.stopPropagation();
        pick();
      },
      true
    );
    document.addEventListener(
      'keydown',
      (e) => {
        if (!on || !current) return;
        const parent = current.parentElement;
        const keys: Record<string, () => void> = {
          ArrowUp: () => {
            if (!parent || parent === document.body) return;
            trail.push(current as Element);
            show(parent);
          },
          ArrowDown: () => {
            const child = trail.pop();
            if (child) show(child);
          },
          Enter: pick,
          Escape: () => {
            stop();
            say('');
          },
        };
        if (!keys[e.key]) return;
        e.preventDefault();
        e.stopPropagation();
        keys[e.key]();
      },
      true
    );
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
}

/** The targets that could name the picked element, best first: words, area, kind, id, then a CSS path. */
function candidates(page: Page, kinds: Record<string, string>): Promise<TWalkthroughTarget[]> {
  return page.locator(`[${PICKED}]`).evaluate((el, kinds) => {
    const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
    const out: unknown[] = [];
    const words = [
      el.getAttribute('aria-label'),
      el.id ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent : null,
      el.getAttribute('placeholder'),
      el.getAttribute('title'),
    ];
    const text = (el as HTMLElement).innerText ?? '';
    if (!text.trim().includes('\n')) words.unshift(text);
    for (const word of words.map(norm)) if (word && word.length <= 60) out.push(word);
    const first = norm(text.trim().split('\n')[0]);
    if (first && text.trim().includes('\n')) out.push({ area: first });
    for (const [kind, css] of Object.entries(kinds))
      if (el.matches(`:is(${css}):not(:is(${css}) *)`)) out.push({ kind });
    for (const id of [el.getAttribute('data-testid'), el.id]) if (id) out.push({ id });
    const path: string[] = [];
    let at: Element | null = el;
    while (at && at !== document.body) {
      const id = at.getAttribute('data-testid');
      if (id) {
        path.unshift(`[data-testid="${id}"]`);
        break;
      }
      const tag = at.tagName.toLowerCase();
      const same = at.parentElement
        ? [...at.parentElement.children].filter((c) => c.tagName === at?.tagName)
        : [];
      path.unshift(same.length > 1 ? `${tag}:nth-of-type(${same.indexOf(at) + 1})` : tag);
      at = at.parentElement;
    }
    out.push({ selector: path.join(' > ') });
    return out as never;
  }, kinds);
}

/** The first candidate that finds the picked element alone; `weak` when it is a CSS selector. */
async function bestTarget(page: Page) {
  for (const target of await candidates(page, TARGET_KIND_SELECTOR)) {
    const found = await findTarget(page, { target }, 0).catch(() => null);
    const words = typeof target === 'string';
    const same = await found
      ?.evaluate(
        (el, { picked, words }) =>
          el.hasAttribute(picked) || (words && !!el.querySelector(`[${picked}]`)),
        { picked: PICKED, words }
      )
      .catch(() => false);
    if (same) return { target, weak: typeof target === 'object' && TargetForm.Selector in target };
  }
  return null;
}

/**
 * Opens the app with a "Pick an element" button, for `pnpm walkthroughs pick`. When the author picks an
 * element, it finds the first target that finds that element alone, prints it as a YAML `target:` line,
 * copies it to the clipboard and shows it in the page. A CSS selector target comes with a warning, as it
 * breaks when the page changes.
 * @param context - A visible, signed-in browser context, from `openBrowser`.
 * @param startUrl - The page to open first.
 * @returns A promise that resolves when the browser window closes.
 * @throws When the page cannot be opened, or when `pick` already ran on this context.
 */
export async function pick(context: BrowserContext, startUrl: string): Promise<void> {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => undefined);
  await context.addInitScript(pickerOverlay);
  await context.exposeBinding('__walkthroughPicked', async ({ page }) => {
    const best = await bestTarget(page);
    const line = best ? stringify({ target: best.target }).trim() : '';
    const weak = best?.weak
      ? '\nWeak target: it breaks if the page changes. Ask an engineer for a data-testid.'
      : '';
    const message = best
      ? `${line}\n\nCopied: paste it under the action.${weak}`
      : 'No target finds that element alone: try ↑ to pick a larger one.';
    console.log(`\n${message}`);
    if (best)
      await page
        .evaluate((text) => navigator.clipboard.writeText(text), line)
        .catch(() => undefined);
    await page.evaluate(
      (text) =>
        (window as unknown as { __walkthroughSay: (t: string) => void }).__walkthroughSay(text),
      message
    );
  });
  const page = context.pages()[0] ?? (await context.newPage());
  await page.goto(startUrl);
  console.log('Pick button is at the bottom left of the page. Close the browser window when done.');
  await new Promise<void>((done) => context.on('close', () => done()));
}
