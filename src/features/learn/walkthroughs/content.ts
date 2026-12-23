import { ManifestSchema } from '@/features/learn/walkthroughs/schema';
import { mediaUrl } from '@/features/media/helpers';

import type { TWalkthrough } from '@/features/learn/walkthroughs/types';
import type { TMediaName } from '@/features/media/types';

/**
 * Checks the generated manifests against `ManifestSchema` and returns the valid ones, sorted A to Z by
 * title, with each image name turned into its URL by `mediaUrl`. A broken manifest, or one with an image
 * that `src/features/media/manifest.json` does not list, is logged with `console.error` and left out, so
 * one bad file never breaks a page.
 * @param modules - The imported manifest modules, keyed by file path. A module's `default` export is used when it has one.
 * @returns The valid walkthroughs, sorted by `spec.title`.
 */
export function parseWalkthroughs(modules: Record<string, unknown>): TWalkthrough[] {
  return Object.entries(modules)
    .flatMap(([file, mod]) => {
      const data = (mod as { default?: unknown }).default ?? mod;
      const parsed = ManifestSchema.safeParse(data);
      try {
        if (!parsed.success) throw parsed.error.issues;
        return [
          { ...parsed.data, images: parsed.data.images.map((n) => mediaUrl(n as TMediaName)) },
        ];
      } catch (error) {
        // biome-ignore lint/suspicious/noConsole: a broken manifest must show without breaking the page
        console.error(`Walkthrough ${file} is invalid:`, error);
        return [];
      }
    })
    .sort((a, b) => a.spec.title.localeCompare(b.spec.title));
}

/** Every valid walkthrough in `generated/*.json`, sorted A to Z by title, loaded eagerly with `import.meta.glob`. */
export const WALKTHROUGHS = parseWalkthroughs(
  import.meta.glob<unknown>('./generated/*.json', { eager: true })
);

/**
 * Finds a walkthrough by id, for the Learn page's selected walkthrough.
 * @param id - The walkthrough id, or null when none is selected.
 * @returns The walkthrough with that id, else the first one A to Z, or undefined when there are none.
 */
export const walkthroughOf = (id: string | null): TWalkthrough | undefined =>
  WALKTHROUGHS.find((w) => w.id === id) ?? WALKTHROUGHS[0];
