import { atom, useAtomValue } from 'jotai';

const atomArtifact = atom('Morphology');

export function useCurrentExplorerArtifactValue() {
  return useAtomValue(atomArtifact);
}
