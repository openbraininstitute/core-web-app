'use client';

import { createContext, useContext } from 'react';

import type { Dispatch, SetStateAction } from 'react';

type TProjectLetIn = { isLetIn: boolean; letIn: Dispatch<SetStateAction<boolean>> };

export const ProjectLetIn = createContext<TProjectLetIn | null>(null);

export function useIsProjectLetIn() {
  return useContext(ProjectLetIn)?.isLetIn ?? true;
}
