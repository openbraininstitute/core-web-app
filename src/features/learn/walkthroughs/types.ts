import type { Locator, Page } from 'playwright';
import type { z } from 'zod';
import type {
  PdfFont,
  ResizeSide,
  TargetForm,
  TargetKind,
  WalkthroughAction,
  WalkthroughView,
} from './constants.ts';
import type { watchNetwork } from './generator/browser.ts';
import type {
  ActionSchema,
  ManifestSchema,
  MarkSchema,
  SpecSchema,
  StepSchema,
  TargetSchema,
} from './schema.ts';

export type TWalkthroughActionKind = (typeof WalkthroughAction)[keyof typeof WalkthroughAction];
export type TTargetKind = (typeof TargetKind)[keyof typeof TargetKind];

export type TWalkthroughSpec = z.infer<typeof SpecSchema>;
export type TWalkthroughStep = z.infer<typeof StepSchema>;
export type TWalkthroughActionSpec = z.infer<typeof ActionSchema>;
export type TWalkthroughTarget = z.infer<typeof TargetSchema>;

export type TWalkthrough = z.infer<typeof ManifestSchema>;
export type TWalkthroughMark = z.infer<typeof MarkSchema>;
export type TWalkthroughBox = TWalkthroughMark['box'];

export type TTargetForm =
  | { form: typeof TargetForm.Text; value: string }
  | { form: typeof TargetForm.Area; value: string }
  | { form: typeof TargetForm.Kind; value: TTargetKind }
  | { form: typeof TargetForm.Id; value: string }
  | { form: typeof TargetForm.Selector; value: string };

export type TWalkthroughFrame = TWalkthroughActionSpec &
  TWalkthroughMark & {
    step: number;
    index: number;
    label: string;
  };

export interface IPinnedWalkthrough {
  id: string;
  at: number;
  open: boolean;
  /** The window's width, px, once it has been dragged to another. */
  width?: number;
  playing?: boolean;
}

export interface IAutoplayOptions {
  at: number;
  frames: TWalkthroughFrame[];
  playing: boolean;
  /** False keeps the play state but stops the clock, while its frames are out of sight. */
  visible?: boolean;
  goTo: (at: number) => void;
  setPlaying: (playing: boolean) => void;
}

export type TResizeSide = (typeof ResizeSide)[keyof typeof ResizeSide];
export type TWalkthroughView = (typeof WalkthroughView)[keyof typeof WalkthroughView];

export type TPdfFont = (typeof PdfFont)[keyof typeof PdfFont];
/** Text's width, pt, in one of the PDF's fonts at a size. */
export type TMeasure = (text: string, font: TPdfFont, size: number) => number;
export type TTextRun = { text: string; font: TPdfFont; link?: string };
export type TTextBlock = {
  runs: TTextRun[];
  size: number;
  indent: number;
  colour: string;
  bullet?: string;
  gap: number;
};
export type TTextLine = {
  pieces: (TTextRun & { x: number; w: number })[];
  size: number;
  colour: string;
  gap: number;
  bullet?: { text: string; x: number };
  badge?: number;
};
export type TMarkdownNode = {
  type: string;
  value?: string;
  url?: string;
  alt?: string | null;
  depth?: number;
  ordered?: boolean | null;
  start?: number | null;
  children?: TMarkdownNode[];
};
export type TPdfPage = {
  step: number;
  title: string;
  image: TWalkthroughFrame['image'];
  frames: TWalkthroughFrame[];
};
export type TPdfLink = { url: string; rect: [number, number, number, number] };
export type TPdfDrawn = { content: string; image: number | null; links: TPdfLink[] };
export type TPdfImage = { w: number; h: number; flate: Uint8Array };

export type TSettings = { project?: string };
export type TNetwork = ReturnType<typeof watchNetwork>;
export type TRunResult = { shots: Buffer[]; files: string[]; marks: TWalkthroughMark[][] };
export type TSpecRead = { id: string; spec?: TWalkthroughSpec; errors: string[] };
export type TTargetScope = Page | Locator;
export type TTargetWay = { what: string; find: (scope: TTargetScope, page: Page) => Locator };
