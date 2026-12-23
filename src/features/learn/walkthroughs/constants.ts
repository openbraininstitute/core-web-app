/**
 * What an action in a walkthrough spec does in the app. Each action makes one screenshot.
 * `Point` and `Highlight` only mark the target and do nothing in the app; `Highlight` tints a large part and dims the rest.
 */
export const WalkthroughAction = {
  Click: 'click',
  /** Types the action's `value` in a text field. */
  Type: 'type',
  /** Picks the action's `value` in a drop-down. */
  Choose: 'choose',
  Point: 'point',
  Highlight: 'highlight',
} as const;

/**
 * The ways a spec's `target` can name an element. `Text` is a plain string target; the others are the
 * keys of the object form (`{ area: ... }`, `{ kind: ... }`, ...).
 */
export const TargetForm = {
  /** The words shown on the element: a button, link, tab, field label, placeholder or text. */
  Text: 'text',
  /** A panel or section, found by its title. */
  Area: 'area',
  /** The only element of one {@link TargetKind} on the screen. */
  Kind: 'kind',
  /** A `data-testid` or `id`. */
  Id: 'id',
  /** A CSS selector. */
  Selector: 'selector',
} as const;

/** The kinds of element a `{ kind: ... }` target can name. Each maps to CSS in {@link TARGET_KIND_SELECTOR}. */
export const TargetKind = {
  Table: 'table',
  List: 'list',
  Dialog: 'dialog',
  Menu: 'menu',
  Form: 'form',
  Image: 'image',
  Canvas: 'canvas',
} as const;

/**
 * The CSS selector that finds each {@link TargetKind}: its HTML tags and ARIA roles.
 * The generator matches only the outermost element, and the picker uses it to suggest a `kind` target.
 */
export const TARGET_KIND_SELECTOR: Record<(typeof TargetKind)[keyof typeof TargetKind], string> = {
  table: 'table, [role="table"], [role="grid"], [role="treegrid"]',
  list: 'ul, ol, [role="list"], [role="listbox"]',
  dialog: '[role="dialog"], [role="alertdialog"], dialog[open]',
  menu: '[role="menu"], [role="menubar"]',
  form: 'form, [role="form"]',
  image: 'img, [role="img"]',
  canvas: 'canvas',
};

/** The size of the browser window the screenshots are taken in, CSS px. Mark boxes use the same space. */
export const SHOT = { w: 1456, h: 819 } as const;
/** Device pixels per CSS px in the screenshots, so a screenshot file is twice the size of {@link SHOT}. */
export const SHOT_SCALE = 2;

/**
 * How long Play shows one frame, ms: `base` plus `perChar` for each character of the frame's title and
 * description, never more than `most`.
 */
export const FRAME_TIME = { base: 2600, perChar: 35, most: 9000 } as const;

/** Where the callout sits next to the marked box on the stage. */
export const CalloutSide = {
  Right: 'right',
  Left: 'left',
  Below: 'below',
  Above: 'above',
} as const;

/**
 * How the stage zooms into a mark. `zoom` is the scale factor for a small mark. A mark that covers more
 * than `bigShare` of the screenshot's area (0 to 1) is shown without zoom.
 */
export const CAMERA = { zoom: 1.08, bigShare: 0.25 } as const;

/** The spec `page` value for the project's home: its URL has no page segment. */
export const HOME_PAGE = 'home';

/** The media folder of the screenshots, under `public/media/`: one folder per walkthrough id under it. */
export const IMAGE_ROOT = 'learn/walkthroughs';

/** The sessionStorage key of the pinned walkthrough (rule 17 format). */
export const PINNED_STORAGE_KEY = 'learn:202612171:walkthrough:pinned';

/** A valid walkthrough id, which is also its spec file name: kebab-case, lowercase letters and digits. */
export const WALKTHROUGH_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** The PDF font resource names. They point to the built-in Helvetica styles and Courier for `Mono`. */
export const PdfFont = {
  Regular: 'F1',
  Bold: 'F2',
  Italic: 'F3',
  BoldItalic: 'F4',
  Mono: 'F5',
} as const;

/** The edge of the pinned window that is being dragged to resize it. */
export const ResizeSide = { Left: 'left', Right: 'right' } as const;

/** What the Learn walkthrough page shows: the screenshot steps or the PDF. */
export const WalkthroughView = { Steps: 'steps', Pdf: 'pdf' } as const;

/**
 * The app's cookie that keeps the OBI Assistant panel open or closed. The generator sets `key` to
 * `collapsed` in it, so every run starts with the panel closed.
 */
export const ASSISTANT_PANEL = {
  cookie: 'feature-flags',
  key: 'aiPanelState',
  collapsed: 'collapsed',
} as const;
