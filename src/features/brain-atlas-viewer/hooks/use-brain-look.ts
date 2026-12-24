import { useAtom } from 'jotai';

import { brainLookAtom } from '@/features/brain-atlas-viewer/atoms';
import { ColorTone, DEFAULT_BRAIN_LOOK, LOOKS } from '@/features/brain-atlas-viewer/constants';
import { calmColor } from '@/features/brain-atlas-viewer/helpers';

const sameColor = (color: string) => color;

/** The style the user chose, and the colour it gives to an atlas colour. */
export function useBrainLook() {
  const [stored, choose] = useAtom(brainLookAtom);
  const name = Object.hasOwn(LOOKS, stored) ? stored : DEFAULT_BRAIN_LOOK;
  return {
    name,
    choose,
    toColor: LOOKS[name].tone === ColorTone.Calm ? calmColor : sameColor,
  };
}
