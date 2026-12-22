import { useWorkspace } from '@/ui/hooks/use-workspace';

/**
 * @returns The workspace `projectId`, or `null` outside a project.
 */
export function useParamProjectId(): string | null {
  return useWorkspace().projectId ?? null;
}

/**
 * @returns The workspace `virtualLabId`, or `null` outside a virtual lab.
 */
export function useParamVirtualLabId(): string | null {
  return useWorkspace().virtualLabId ?? null;
}
