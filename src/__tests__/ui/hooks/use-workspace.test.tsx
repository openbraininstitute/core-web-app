import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useWorkspace } from '@/ui/hooks/use-workspace';
import { WorkspaceProvider } from '@/ui/hooks/workspace-provider';

import type { ReactNode } from 'react';

const params = vi.hoisted(() => ({ current: {} as Record<string, string | undefined> }));
vi.mock('next/navigation', () => ({ useParams: () => params.current }));

describe('useWorkspace', () => {
  it('keeps the ids of its project while another page holds the URL', () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <WorkspaceProvider virtualLabId="lab" projectId="project">
        {children}
      </WorkspaceProvider>
    );
    params.current = { virtualLabId: 'lab', projectId: 'project' };
    const { result, rerender } = renderHook(() => useWorkspace(), { wrapper });
    const shown = result.current;

    params.current = { courseId: 'course' };
    rerender();

    expect(result.current).toBe(shown);
    expect(result.current).toEqual({ virtualLabId: 'lab', projectId: 'project' });
  });

  it('reads the URL outside a project', () => {
    params.current = { virtualLabId: 'lab', projectId: 'project' };
    const { result } = renderHook(() => useWorkspace());
    expect(result.current).toEqual({ virtualLabId: 'lab', projectId: 'project' });
  });
});
