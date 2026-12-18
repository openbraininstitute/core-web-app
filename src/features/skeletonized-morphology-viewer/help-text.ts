import { VIEW_HELP } from '@/features/viewer-3d/help/view-help';

import type { HelpText } from '@/features/viewer-3d/help/help-button';

/** The help cards of the 3D view's controls. */
export const HELP = {
  ...VIEW_HELP,
  morphology: {
    text: 'How the neurites are drawn: as tubes as wide as the file gives them, or as centre lines.',
    effects: [
      ['Tube', 'Surfaces with their radii. Neurites thinner than a pixel keep their centre line.'],
      ['Line', 'A line along each section, as wide at every zoom.'],
      ['Off', 'Only the soma, the spines and the EM mesh.'],
    ],
    applies: 'view',
  },
  'mesh-opacity': {
    text: 'How much the EM mesh hides what it wraps. Its nearest surface only is drawn.',
    applies: 'view',
  },
  wireframe: {
    text: "The spines' triangles as edges, to see how they were reconstructed.",
    applies: 'view',
  },
  'full-detail': {
    text: 'Spines that are large on the screen are drawn from their full mesh, fetched as you zoom in.',
    effects: [['Off', 'Every spine stays simplified, and nothing more is fetched.']],
    applies: 'view',
  },
  'section-line': {
    text: "The selected section's centre line drawn through everything, with a dot at each point of the file.",
    applies: 'view',
  },
  'centre-dots': {
    text: "A dot at each spine's centre position, as the file gives it.",
    applies: 'view',
  },
  'surface-dots': {
    text: "A dot at each spine's surface position, as the file gives it.",
    applies: 'view',
  },
  'spine-spin': {
    text: 'A spine in focus turns slowly about its axis. A drag stops it until the next spine.',
    applies: 'view',
  },
  ao: {
    text: 'The neurites, soma and spines shade each other where they come close, which helps to read depth.',
    applies: 'view',
  },
  spin: {
    text: 'Turns the view slowly around the target.',
    applies: 'view',
  },
  dark: {
    text: 'A light or a dark background.',
    applies: 'view',
  },
  'colour-by': {
    text: 'What the neurites and the spines are coloured by.',
    effects: [
      [
        'Neurite type',
        'Axon, basal and apical dendrite, as in the morphology viewer. Spines take a pale tint.',
      ],
      ['Arbor', 'One colour per arbor, as in the arbor list.'],
      ['Spine type', 'Each spine by its type; the neurites go grey.'],
    ],
    applies: 'view',
  },
  key: {
    text: 'What is drawn, with its colour and an eye to hide it. Click a colour to change it: the list and the charts follow.',
    applies: 'view',
  },
  'reset-colours': {
    text: 'Back to the colours the viewer starts with, the EM mesh included.',
    applies: 'view',
  },
} satisfies Record<string, HelpText>;
