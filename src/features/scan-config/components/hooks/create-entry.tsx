'use client';

import { createContext, useContext } from 'react';

import type { TAddNewEntry, TTakeAddNewRequest } from '@/features/scan-config/types';

const AddNewEntryContext = createContext<TAddNewEntry | undefined>(undefined);

/** Lets a reference field start adding the block it points to. Absent outside the template. */
export const AddNewEntryProvider = AddNewEntryContext.Provider;

export function useAddNewEntry(): TAddNewEntry | undefined {
  return useContext(AddNewEntryContext);
}

const TakeAddNewRequestContext = createContext<TTakeAddNewRequest | undefined>(undefined);

/** Lets a dictionary's variant picker take the pending add-new request. */
export const TakeAddNewRequestProvider = TakeAddNewRequestContext.Provider;

export function useTakeAddNewRequest(): TTakeAddNewRequest | undefined {
  return useContext(TakeAddNewRequestContext);
}
