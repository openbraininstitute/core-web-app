'use client';

import { createContext, useContext } from 'react';

import type { TOpenBlock } from '@/features/scan-config/types';

const OpenBlockContext = createContext<TOpenBlock | undefined>(undefined);

/** Lets a form open another block, as picking it in the list does. Absent outside the template. */
export const OpenBlockProvider = OpenBlockContext.Provider;

export function useOpenBlock(): TOpenBlock | undefined {
  return useContext(OpenBlockContext);
}
