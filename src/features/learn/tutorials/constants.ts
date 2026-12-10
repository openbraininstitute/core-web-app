import {
  AnalysisIcon,
  DataIcon,
  GenerationIcon,
  SimulateIcon,
  VirtualLabIcon,
  WorkflowsIcon,
} from '@/features/learn/components/icons';

/** The Learn tutorials' fields. The tutorials are Markdown files in `videos/`, parsed by `content.ts`. */

export const TUTORIAL_CATEGORIES = [
  'analysis',
  'data',
  'generation',
  'simulate',
  'virtual-lab',
  'workflows',
] as const;

export type TTutorialCategory = (typeof TUTORIAL_CATEGORIES)[number];

/** The tutorial the project home's Tutorials opens on. */
export const DEFAULT_GET_STARTED_VIDEO_SLUG = 'how-to-explore-data';

export const OTHER_TOPIC = 'Other';

/** Each Sanity category's icon, by its lower-case name; one not listed here gets OtherTopicIcon. */
export const TOPIC_ICONS = {
  analysis: AnalysisIcon,
  data: DataIcon,
  generation: GenerationIcon,
  simulate: SimulateIcon,
  'virtual-lab': VirtualLabIcon,
  workflows: WorkflowsIcon,
} as const;
