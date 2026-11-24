'use client';

import { createContext, useContext } from 'react';

/** Opens a block of a dictionary in the form, as picking it in the block list does. */
export type OpenBlock = (rootElement: string, entry: string) => void;

const OpenBlockContext = createContext<OpenBlock | undefined>(undefined);

/** Lets a field in the form open another block, such as the one it references. Absent outside the template. */
export const OpenBlockProvider = OpenBlockContext.Provider;

export function useOpenBlock(): OpenBlock | undefined {
  return useContext(OpenBlockContext);
}
