import { TUTORIALS } from '@/features/learn/tutorials/content';
import { EmptyTutorials, TutorialGrid } from '@/ui/segments/project/get-started/elements/tutorial';

export function TutorialList() {
  if (!TUTORIALS.length) {
    return <EmptyTutorials />;
  }

  return <TutorialGrid tutorials={TUTORIALS} />;
}
