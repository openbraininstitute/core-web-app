/*
 * The Learn page's Teach section: what the platform offers someone teaching a class on it, one
 * topic at a time. A first draft of the copy, for judging; the Dev settings' Sections can leave it off.
 */

export type TTeachTopic = {
  id: string;
  title: string;
  /** One line, under the title on the left and in the callout on the right. */
  short: string;
  body: string[];
  /** What it takes, in order. */
  steps?: string[];
  /** At a glance: a short value and what it is. */
  facts?: { value: string; label: string }[];
};
