export const WalkthroughAction = {
  Click: 'click',
  Type: 'type',
  Choose: 'choose',
  Point: 'point',
  Highlight: 'highlight',
} as const;

export const TargetForm = {
  Text: 'text',
  Area: 'area',
  Kind: 'kind',
  Id: 'id',
  Selector: 'selector',
} as const;

export const TargetKind = {
  Table: 'table',
  List: 'list',
  Dialog: 'dialog',
  Menu: 'menu',
  Form: 'form',
  Image: 'image',
  Canvas: 'canvas',
} as const;

export const TARGET_KIND_SELECTOR: Record<(typeof TargetKind)[keyof typeof TargetKind], string> = {
  table: 'table, [role="table"], [role="grid"], [role="treegrid"]',
  list: 'ul, ol, [role="list"], [role="listbox"]',
  dialog: '[role="dialog"], [role="alertdialog"], dialog[open]',
  menu: '[role="menu"], [role="menubar"]',
  form: 'form, [role="form"]',
  image: 'img, [role="img"]',
  canvas: 'canvas',
};

/** The browser window the screenshots are taken in, CSS px. */
export const SHOT = { w: 1456, h: 819 } as const;
/** Device pixels per CSS px in the screenshots. */
export const SHOT_SCALE = 2;

export const FRAME_TIME = { base: 2600, perChar: 35, most: 9000 } as const;

export const CalloutSide = {
  Right: 'right',
  Left: 'left',
  Below: 'below',
  Above: 'above',
} as const;

export const CAMERA = { zoom: 1.08, bigShare: 0.25 } as const;

export const HOME_PAGE = 'home';

export const IMAGE_ROOT = '/images/learn/walkthroughs';

export const PINNED_STORAGE_KEY = 'learn:202612171:walkthrough:pinned';

export const WALKTHROUGH_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const PdfFont = {
  Regular: 'F1',
  Bold: 'F2',
  Italic: 'F3',
  BoldItalic: 'F4',
  Mono: 'F5',
} as const;

export const ResizeSide = { Left: 'left', Right: 'right' } as const;

export const WalkthroughView = { Steps: 'steps', Pdf: 'pdf' } as const;

/** The app's cookie that keeps the OBI Assistant panel open or closed: walkthroughs start with it closed. */
export const ASSISTANT_PANEL = {
  cookie: 'feature-flags',
  key: 'aiPanelState',
  collapsed: 'collapsed',
} as const;
