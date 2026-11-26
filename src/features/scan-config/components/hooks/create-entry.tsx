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

/**
 * Starts adding a block to a dictionary the way its "Add" button does (the variant picker opens),
 * and calls `onCreated` once, with the new block's name and value, when a variant is picked in that
 * picker (the template holds the request; the picker takes it, see `TakeAddNewRequest`). If the
 * form moves elsewhere without a pick, `onCreated` is dropped and nothing changes.
 */
export type AddNewEntry = (
  rootElement: string,
  onCreated: (entry: string, block: Record<string, unknown>) => void
) => void;

const AddNewEntryContext = createContext<AddNewEntry | undefined>(undefined);

/** Lets a reference field start adding the block it points to. Absent outside the template. */
export const AddNewEntryProvider = AddNewEntryContext.Provider;

export function useAddNewEntry(): AddNewEntry | undefined {
  return useContext(AddNewEntryContext);
}

/**
 * Called by a dictionary's variant picker right after it creates a block: the request a reference
 * field left for that dictionary, if it is still pending, and then none. The request's `onCreated`
 * points the field at the new block.
 */
export type TakeAddNewRequest = (rootElement: string) => {
  onCreated: (entry: string, block: Record<string, unknown>) => void;
} | null;

const TakeAddNewRequestContext = createContext<TakeAddNewRequest | undefined>(undefined);

export const TakeAddNewRequestProvider = TakeAddNewRequestContext.Provider;

export function useTakeAddNewRequest(): TakeAddNewRequest | undefined {
  return useContext(TakeAddNewRequestContext);
}
