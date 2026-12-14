import { capitalize } from 'es-toolkit';

import { OtherTopicIcon } from '@/features/learn/components/icons';
import { OTHER_TOPIC, TOPIC_ICONS } from '@/features/learn/tutorials/constants';

import type { TTutorial } from '@/features/learn/tutorials/types';

/** A tutorial's category, or Other when it has none. */
export const categoryOf = (t: TTutorial) => t.category?.trim() || OTHER_TOPIC;
/** A category as Sanity names it (`virtual-lab`), as shown (`Virtual lab`). */
export const topicLabel = (category: string) => capitalize(category.replaceAll('-', ' '));
/** A category's icon; one not in TOPIC_ICONS gets OtherTopicIcon. */
export const iconOf = (category: string) =>
  TOPIC_ICONS[category.toLowerCase() as keyof typeof TOPIC_ICONS] ?? OtherTopicIcon;
