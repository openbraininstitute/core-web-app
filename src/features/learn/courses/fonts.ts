const pageFont = (token: string, fallback: string) =>
  typeof document === 'undefined'
    ? fallback
    : getComputedStyle(document.documentElement).getPropertyValue(token).trim() || fallback;

/** The app's sans for canvas text: a canvas cannot resolve `var(--font-sans)`, so it is read from the page once. */
export const FONT = pageFont('--font-sans', 'ui-sans-serif, system-ui, sans-serif');

/** The app's monospace stack (Tailwind's `font-mono`) for canvas text. */
export const MONO = pageFont(
  '--font-mono',
  'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'
);
