import { z } from 'zod';

import { IMAGE_ROOT, TargetKind, WALKTHROUGH_ID, WalkthroughAction } from './constants.ts';

const Words = z.string().trim().min(1, 'is empty');
const Title = (most: number) =>
  Words.max(most, `is too long: at most ${most} characters, so it fits the PDF heading`);
const Fraction = z.number().min(0).max(1);

const TargetForm = z
  .strictObject({
    text: Words.optional(),
    area: Words.optional(),
    kind: z.enum(TargetKind).optional(),
    id: Words.optional(),
    selector: Words.optional(),
  })
  .refine(
    (target) => Object.values(target).filter((v) => v !== undefined).length === 1,
    'takes exactly one of: text, area, kind, id, selector'
  );

export const TargetSchema = z.union([Words, TargetForm]);

export const ActionSchema = z
  .strictObject({
    action: z.enum(WalkthroughAction),
    target: TargetSchema,
    value: z.union([z.string(), z.number()]).optional(),
    inside: Words.optional(),
    number: z.int().positive().optional(),
    at: z.strictObject({ x: Fraction, y: Fraction }).optional(),
    title: Words.optional(),
    description: Words.optional(),
  })
  .superRefine((action, ctx) => {
    const typed =
      action.action === WalkthroughAction.Type || action.action === WalkthroughAction.Choose;
    if (typed && action.value === undefined)
      ctx.addIssue({
        code: 'custom',
        path: ['value'],
        message: `is needed for "${action.action}": what to type or pick`,
      });
    if (!typed && action.value !== undefined)
      ctx.addIssue({
        code: 'custom',
        path: ['value'],
        message: 'is only for "type" and "choose"',
      });
  });

export const StepSchema = z.strictObject({
  title: Title(40).optional(),
  actions: z.array(ActionSchema).min(1, 'needs at least one action'),
});

export const SpecSchema = z.strictObject({
  title: Title(60),
  description: Words.optional(),
  page: Words,
  sections: z.array(Words).min(1).optional(),
  steps: z.array(StepSchema).min(1, 'needs at least one step'),
});

const Box = z.strictObject({
  x: z.number(),
  y: z.number(),
  w: z.number().positive(),
  h: z.number().positive(),
});

/** Where an action's target is on which screenshot, in CSS px of `shot`. */
export const MarkSchema = z.strictObject({
  image: z.int().nonnegative(),
  box: Box,
  radius: z.number().nonnegative(),
});

export const ManifestSchema = z
  .strictObject({
    id: z.string().regex(WALKTHROUGH_ID),
    spec: SpecSchema,
    shot: z.strictObject({ w: z.int().positive(), h: z.int().positive() }),
    images: z.array(z.string().startsWith(`${IMAGE_ROOT}/`)).min(1),
    marks: z.array(z.array(MarkSchema)),
  })
  .superRefine((manifest, ctx) => {
    const { steps } = manifest.spec;
    const fits =
      manifest.marks.length === steps.length &&
      steps.every((step, s) => manifest.marks[s].length === step.actions.length);
    if (!fits) ctx.addIssue({ code: 'custom', path: ['marks'], message: 'do not match the steps' });
    if (manifest.marks.flat().some((mark) => mark.image >= manifest.images.length))
      ctx.addIssue({ code: 'custom', path: ['marks'], message: 'name an image there is not' });
  });
