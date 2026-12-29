'use client';

import { z } from 'zod';

export type ErrorComponentProps = {
  error: Error;
  reset: () => void;
};

export interface ServerSideComponentProp<Params, SearchParams> {
  params: Promise<Params>;
  searchParams: Promise<SearchParams>;
}

export const WorkspaceContextSchema = z.object({
  virtualLabId: z.string(),
  projectId: z.string(),
});

export type WorkspaceContext = z.infer<typeof WorkspaceContextSchema>;
export type AwaitedType<T> = T extends Promise<infer U> ? U : T;
