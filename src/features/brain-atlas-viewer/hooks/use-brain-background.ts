import { useAtom } from 'jotai';

import { brainBackgroundAtom } from '@/features/brain-atlas-viewer/atoms';
import { BACKGROUNDS, DEFAULT_BRAIN_BACKGROUND } from '@/features/brain-atlas-viewer/constants';

/** The background the user chose; it is stored in the browser and used again on the next visit. */
export function useBrainBackground() {
  const [stored, choose] = useAtom(brainBackgroundAtom);
  const name = Object.hasOwn(BACKGROUNDS, stored) ? stored : DEFAULT_BRAIN_BACKGROUND;
  return { name, settings: BACKGROUNDS[name], choose };
}
