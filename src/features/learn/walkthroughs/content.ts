import { ManifestSchema } from '@/features/learn/walkthroughs/schema';

import type { TWalkthrough } from '@/features/learn/walkthroughs/types';

/** The valid manifests, A to Z. It logs and drops a broken one, so one bad file never breaks a page. */
export function parseWalkthroughs(modules: Record<string, unknown>): TWalkthrough[] {
  return Object.entries(modules)
    .flatMap(([file, mod]) => {
      const data = (mod as { default?: unknown }).default ?? mod;
      const parsed = ManifestSchema.safeParse(data);
      if (parsed.success) return [parsed.data];
      // biome-ignore lint/suspicious/noConsole: a broken manifest must show without breaking the page
      console.error(`Walkthrough ${file} is invalid:`, parsed.error.issues);
      return [];
    })
    .sort((a, b) => a.spec.title.localeCompare(b.spec.title));
}

// shortcut: every manifest is in the bundle (a few KB each); load steps on open past ~20 walkthroughs
export const WALKTHROUGHS = parseWalkthroughs(
  import.meta.glob<unknown>('./generated/*.json', { eager: true })
);

/** The walkthrough with that id, else the first. */
export const walkthroughOf = (id: string | null): TWalkthrough | undefined =>
  WALKTHROUGHS.find((w) => w.id === id) ?? WALKTHROUGHS[0];
