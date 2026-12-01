import { BASIC_ELECTRICAL_PHYSICS_SLIDES } from '@/features/learn/slides/basic-electrical-physics';
import { BRAIN_MODELING_SLIDES } from '@/features/learn/slides/brain-modeling';
import { BRAIN_MODELING_KIDS_SLIDES } from '@/features/learn/slides/brain-modeling-kids';
import { COMPARTMENTAL_MODELING_SLIDES } from '@/features/learn/slides/compartmental-modeling';
import { COMPARTMENTAL_NEURON_SLIDES } from '@/features/learn/slides/compartmental-neuron';
import { CORTICAL_CELLS_SLIDES } from '@/features/learn/slides/cortical-cells';
import { ELECTRICAL_PHYSICS_SLIDES } from '@/features/learn/slides/electrical-physics';
import { ELECTRICAL_PHYSICS_FIRST_TAKE_SLIDES } from '@/features/learn/slides/electrical-physics-first-take';
import { ELECTRICAL_TERMS } from '@/features/learn/slides/electrical-terms';
import { ENTITYSDK_SLIDES } from '@/features/learn/slides/entitysdk';
import { MEMBRANE_BASICS_SLIDES } from '@/features/learn/slides/membrane-basics';
import { MISC_SLIDES } from '@/features/learn/slides/misc';
import { MTYPE_GAME_SLIDES } from '@/features/learn/slides/mtype-game';
import { NEURON_VS_JAXLEY_SLIDES } from '@/features/learn/slides/neuron-vs-jaxley';
import { NEUROTRANSMITTERS_SLIDES } from '@/features/learn/slides/neurotransmitters';
import { PLATFORM_SLIDES } from '@/features/learn/slides/platform';
import { PYTHON_SLIDES } from '@/features/learn/slides/python';
import { SYNAPSE_PLASTICITY_SLIDES } from '@/features/learn/slides/synapse-plasticity';
import { SYNAPSES_SLIDES } from '@/features/learn/slides/synapses';
import { TSODYKS_MARKRAM_SLIDES } from '@/features/learn/slides/tsodyks-markram';
import { VALIDATION_SLIDES } from '@/features/learn/slides/validation';
import { WHY_MODEL_SLIDES } from '@/features/learn/slides/why-model';

import type { SlideTerm } from '@/features/learn/components/walkthrough/Terms';
import type { Slide } from '@/features/learn/components/walkthrough/Walkthrough';

type LearnLevel = 'Beginner' | 'Intermediate' | 'Advanced' | 'All levels';

/** A look a course can have of its own, other than the courses' usual one. */
export const CourseStyle = { Kids: 'kids' } as const;
export type TCourseStyle = (typeof CourseStyle)[keyof typeof CourseStyle];

/** A course in Learn: for now, one deck of slides. */
export type LearnCourse = {
  /** Its URL segment, and its key in the learner's progress. */
  id: string;
  title: string;
  level: LearnLevel;
  description: string;
  slides: Slide[];
  /** Not yet polished: listed apart, under "Rough / Misc". */
  rough?: boolean;
  /** The figure the Learn page shows of it, live: one of its slides' own. */
  preview: NonNullable<Slide['widget']>;
  /** The terms its slides' titles explain, in pop-ups. */
  terms?: SlideTerm[];
  /** Its own look, where it has one. */
  style?: TCourseStyle;
};

export const LEARN_COURSES: LearnCourse[] = [
  {
    id: 'brain-modeling',
    title: 'Introduction to brain modeling',
    level: 'Beginner',
    description:
      'From whole brains down to a patch of membrane: the cells brains are made of and the many kinds of neuron, how neurons communicate to drive behaviour and change as an animal learns, the three parts of a neuron, and how charge on a dendrite’s membrane makes a voltage.',
    slides: BRAIN_MODELING_SLIDES,
    // slide 1's, the course's first figure: the whole brain
    preview: 'brain',
  },
  {
    id: 'brain-modeling-kids',
    title: 'Introduction to brain modeling for kids',
    level: 'Beginner',
    description:
      'The brain-modeling course told for children: brains and the cells they are made of, how neurons talk to each other and change as we learn, the three parts of a neuron, and the tiny charges that carry its messages.',
    slides: BRAIN_MODELING_KIDS_SLIDES,
    style: CourseStyle.Kids,
    // slide 1's, as the course it retells
    preview: 'brain',
  },
  {
    id: 'python',
    rough: true,
    title: 'How to code in Python',
    level: 'Beginner',
    description:
      'Python from a first line to a simulated neuron: variables, lists, loops, functions and NumPy, every example runnable in the page.',
    slides: PYTHON_SLIDES,
    // slide 1's: a cell to edit and run
    preview: 'python:hello',
  },
  {
    id: 'electrical-physics',
    title: 'The electrical physics of a neuron',
    level: 'Beginner',
    description:
      'A neuron’s membrane of lipids, the inside it separates from the outside, and the ions on both sides; how charges push and pull; then potassium: its channels, its diffusion out of the cell, and the electric field its leaving builds across the membrane.',
    slides: ELECTRICAL_PHYSICS_SLIDES,
    // slide 5's: ions bouncing off the membrane
    preview: 'physics2:barrier',
    terms: ELECTRICAL_TERMS,
  },
  {
    id: 'synapses',
    title: 'Synapses',
    level: 'Beginner',
    description:
      'How a signal crosses from one neuron to the next at a chemical synapse: a spike arriving at the terminal, neurotransmitter released and bound to receptors, their channels opening; AMPA receptors and their reversal potential; and how fast it all happens — glutamate cleared, the receptors deactivating and desensitizing, and the voltage the current makes, slower.',
    slides: SYNAPSES_SLIDES,
    // slide 3's: the synapse at work, a vesicle emptying into the cleft
    preview: 'physics2:release',
    terms: ELECTRICAL_TERMS,
  },
  {
    id: 'compartmental-modeling',
    title: 'A basic introduction to compartmental modeling',
    level: 'Intermediate',
    description:
      'How the electrical physics of a single neuron becomes a model a computer can run: a patch of membrane as a circuit, and its one equation; the neuron cut into compartments, joined by the resistance of its cytoplasm; voltage-gated channels and synapses as conductances; and how the equations are stepped through time.',
    slides: COMPARTMENTAL_MODELING_SLIDES,
    // slide 10's: the dendrite as a cable of compartments
    preview: 'physics:cable',
    terms: ELECTRICAL_TERMS,
  },
  {
    id: 'tsodyks-markram',
    title: 'The Tsodyks–Markram synapse',
    level: 'Intermediate',
    description:
      'Short-term plasticity, and the model of it most used in detailed brain models: depression and facilitation; the resources a spike uses and their recovery, and the three numbers that describe a synapse; release made stochastic, failures and all; and the Blue Brain Project’s version — its synapse types, its receptors, and multivesicular release, from 2019 on.',
    slides: TSODYKS_MARKRAM_SLIDES,
    // slide 2's: a depressing synapse and a facilitating one, under the same spikes
    preview: 'tm:kinds',
  },
  {
    id: 'validation',
    rough: true,
    title: 'Simulations and validation',
    level: 'Intermediate',
    description:
      'Large-scale biophysically detailed models of the brain, why to build them, and how to tell whether one is right: comparing its spikes with real recordings over trials, for single neurons, pairs and populations; the recording techniques behind the data, each with its caveats; and where models are heading.',
    slides: VALIDATION_SLIDES,
    // slide 10's: the same neuron over eight trials, in the data and the model
    preview: 'validation:trials',
  },
  {
    id: 'basic-electrical-physics',
    rough: true,
    title: 'Basic electrical physics',
    level: 'Beginner',
    description:
      'The electrical physics needed to model neuronal circuits, from the ground up, in five sections: basic terms and concepts — charge, the particles that carry it, atoms, molecules and ions, current, force, work, voltage, resistance, conductance, Ohm’s law, capacitance and power; electrical circuits, their parts, and components in parallel and in series; the RC circuit, Kirchhoff’s voltage law, charging a capacitor and the time constant; cable theory; and the electric field.',
    slides: BASIC_ELECTRICAL_PHYSICS_SLIDES,
    preview: 'elec:intro',
  },
  {
    id: 'electrical-physics-first-take',
    rough: true,
    title: 'The electrical physics of a neuron (first take)',
    level: 'Beginner',
    description:
      'The electrical physics a single neuron’s dynamics rests on, close in on a piece of dendrite: charge and voltage, the membrane as a capacitor, current and conductance, diffusion and the equilibrium potential — where the voltage’s field lies, and why the crossings balance — the driving force and rest, the membrane as a circuit and its time constant, the dendrite as a cable and its length constant, voltage-gated channels and the spike — and the one equation behind all of it.',
    slides: ELECTRICAL_PHYSICS_FIRST_TAKE_SLIDES,
    preview: 'physics:zoom',
  },
  {
    id: 'neurotransmitters',
    rough: true,
    title: 'Neurotransmitters',
    level: 'Intermediate',
    description:
      'The neurotransmitters: how a synapse releases them and how their receptors act on the membrane’s voltage, fast and slow, exciting, inhibiting or modulating; then each in turn, with its electrical effect and what it is thought to do — glutamate, GABA, glycine, acetylcholine, the monoamines, adenosine, neuropeptides, endocannabinoids and nitric oxide; how the signal is cleared away; and how brain models describe a synapse.',
    slides: NEUROTRANSMITTERS_SLIDES,
    preview: 'transmitters:intro',
  },
  {
    id: 'neuron-vs-jaxley',
    rough: true,
    title: 'NEURON and Jaxley',
    level: 'Intermediate',
    description:
      'Two simulators of detailed neurons, and how they differ: first what any such simulator does — compartments, coupled by the current between them, stepped implicitly, solved by the Hines algorithm — then NEURON, its NMODL channels, its circuits across processors and its gradient-free fitting; then Jaxley, the same models in JAX, giving the same voltages, with gradients, gradient descent and many simulations at once; side by side; and which the Open Brain Platform uses. Every piece of code shown was run, and what it printed is what is shown.',
    slides: NEURON_VS_JAXLEY_SLIDES,
    preview: 'jaxley:cell',
  },
  {
    id: 'cortical-cells',
    rough: true,
    title: 'The cells of the cortex',
    level: 'Intermediate',
    description:
      'The cortex’s kinds of neuron: the 26 of the rat’s somatosensory cortex, one real cell of each — their families, shapes and layers; the pyramidal cells layer by layer; the interneurons and the parts of the pyramidal cell each aims at; how they fire; their genes; and the microcircuit they make.',
    slides: CORTICAL_CELLS_SLIDES,
    preview: 'kinds',
  },
  {
    id: 'platform',
    rough: true,
    title: 'Introduction to the platform',
    level: 'Beginner',
    description:
      'The platform path: what the Open Brain Platform is for; virtual labs, projects and credits; its sections — Home, Data, an item’s page, Workflows, Notebooks — with what is public and what is private, how models build on each other, and a run from its form to its results; the OBI Assistant, and its tools over MCP; the services behind it; and a first session, end to end. ← goes back to the choice.',
    slides: PLATFORM_SLIDES,
    preview: 'platform:what',
  },
  {
    id: 'entitysdk',
    rough: true,
    title: 'How to use entitysdk',
    level: 'Intermediate',
    description:
      'entitysdk, OBI’s Python client for EntityCore: connecting, searching and filtering, reading an entity’s fields, fetching one by id, downloading its files and working on them, models and recordings, registering your own — every cell as run against production, with what it printed.',
    slides: ENTITYSDK_SLIDES,
    preview: 'sdk:entities',
  },
  {
    id: 'misc',
    rough: true,
    title: 'Miscellaneous',
    level: 'All levels',
    description:
      'Slides that used to end the brain-modeling path, kept together as a course of their own: synapses, the neuron and its inputs, the axon initial segment, and the membrane’s voltage — from separated charge up to the spike.',
    slides: MISC_SLIDES,
    preview: 'morphology',
  },
  {
    id: 'mtype-game',
    rough: true,
    title: 'Guess the morphological type',
    level: 'All levels',
    description:
      'A game of shapes: one real neuron at a time from the rat’s somatosensory cortex, turning, to be named from its shape alone — first excitatory or inhibitory, then the eleven excitatory kinds by their dendrites, the fifteen kinds of interneuron by their axons, and all 26 together, four choices to a cell.',
    slides: MTYPE_GAME_SLIDES,
    // slide 5's: the whole game, playable on the card
    preview: 'mtypes:all',
  },
  {
    id: 'why-model',
    rough: true,
    title: 'Why model the brain?',
    level: 'All levels',
    description:
      'Why model the brain, why it has been hard, and how the Open Brain Institute sets out to make it possible for everyone.',
    slides: WHY_MODEL_SLIDES,
    // its first slide's: the mouse brain, turning
    preview: 'brain',
  },
  {
    id: 'membrane-basics',
    rough: true,
    title: 'Charge, voltage and the membrane potential',
    level: 'Beginner',
    description:
      'One soma and four ideas, each a widget to play with: voltage as separated charge, equilibrium potentials, the resting potential, and charging the membrane.',
    slides: MEMBRANE_BASICS_SLIDES,
    preview: 'charge',
  },
  {
    id: 'compartmental-neuron',
    rough: true,
    title: 'Compartmental neuron',
    level: 'Intermediate',
    description:
      'A 20-compartment neuron with Hodgkin–Huxley channels: inject current, watch it spread through dendrites and axon, and see spikes relayed to other neurons.',
    slides: COMPARTMENTAL_NEURON_SLIDES,
    preview: 'neuron',
  },
  {
    id: 'synapse-plasticity',
    rough: true,
    title: 'Plasticity at a synapse',
    level: 'Intermediate',
    description:
      'The Tsodyks–Markram model with stochastic release, for depression, facilitation and failures; then calcium-based long-term plasticity, and why timing and extracellular calcium matter.',
    slides: SYNAPSE_PLASTICITY_SLIDES,
    preview: 'synapse-short',
  },
];

export function getLearnCourse(id: string) {
  return LEARN_COURSES.find((course) => course.id === id);
}

/** The Learn page of a project, which a course leads back to. */
export const learnPagePath = (root: string, virtualLabId: string, projectId: string) =>
  `${root}/${virtualLabId}/${projectId}/learn`;

/**
 * Where a course leads back to: the Learn page it was opened from, when `from` is one (perhaps
 * with its course chosen); otherwise the platform, which opens on the learner's last project.
 */
export function learnHome(root: string, from: unknown) {
  const escaped = root.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`^${escaped}/[\\w-]+/[\\w-]+/learn(\\?course=[\\w-]+)?$`);
  return typeof from === 'string' && pattern.test(from) ? from : root;
}

/** A course's own page, full screen: opened on a slide (1 for the first), leading back to `from`. */
export function learnCoursePath(id: string, from: string, slide?: number) {
  const query = new URLSearchParams({ from });
  if (slide && slide > 1) query.set('slide', String(slide));
  return `/app/learn/${id}?${query}`;
}
