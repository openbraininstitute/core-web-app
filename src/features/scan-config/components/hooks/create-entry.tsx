'use client';

import { createContext, useContext } from 'react';

/** Adds a block to a dictionary and opens it in the form, as the block list's "Add" does. */
export type CreateEntry = (rootElement: string, block: Record<string, unknown>) => void;

const CreateEntryContext = createContext<CreateEntry | undefined>(undefined);

/** Lets a form create a block in another dictionary. Absent outside the template. */
export const CreateEntryProvider = CreateEntryContext.Provider;

export function useCreateEntry(): CreateEntry | undefined {
  return useContext(CreateEntryContext);
}
