'use client';

import { createContext, useContext } from 'react';

import type { Dispatch, SetStateAction } from 'react';

type TProjectAccessContext = {
  isAccessGranted: boolean;
  setAccessGranted: Dispatch<SetStateAction<boolean>>;
};

export const ProjectAccessContext = createContext<TProjectAccessContext | null>(null);

export function useIsProjectAccessGranted() {
  return useContext(ProjectAccessContext)?.isAccessGranted ?? true;
}
