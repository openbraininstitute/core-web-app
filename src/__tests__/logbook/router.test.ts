import { renderHook } from '@testing-library/react';
import { createElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useRoute } from '@/features/logbook/router';
import { WorkspaceProvider } from '@/ui/hooks/workspace-provider';

import type { ReactNode } from 'react';

const path = vi.hoisted(() => ({ current: '' }));
vi.mock('next/navigation', () => ({
  usePathname: () => path.current,
  useParams: () => ({ virtualLabId: LAB, projectId: PROJECT }),
}));

const LAB = '11111111-1111-1111-1111-111111111111';
const PROJECT = '22222222-2222-2222-2222-222222222222';
const LOG = '33333333-3333-3333-3333-333333333333';
const OTHER_PROJECT = '44444444-4444-4444-4444-444444444444';
const LOGBOOK = `/app/virtual-lab/${LAB}/${PROJECT}/logbook`;

function inProject({ children }: { children: ReactNode }) {
  return createElement(WorkspaceProvider, { children });
}

const renderRoute = () => renderHook(() => useRoute(), { wrapper: inProject });

describe('useRoute', () => {
  beforeEach(() => {
    path.current = LOGBOOK;
  });

  it('follows the logbook path', () => {
    const { result, rerender } = renderRoute();
    path.current = `${LOGBOOK}/${LOG}`;
    rerender();
    expect(result.current).toEqual({
      project: { virtualLabId: LAB, projectId: PROJECT },
      logId: LOG,
      pageId: null,
    });
  });

  it('keeps its route while another page holds the path', () => {
    const { result, rerender } = renderRoute();
    const shown = result.current;
    path.current = `/app/virtual-lab/${LAB}/${PROJECT}/data`;
    rerender();
    expect(result.current).toBe(shown);
  });

  it("keeps its route while another project's logbook holds the path", () => {
    const { result, rerender } = renderRoute();
    const shown = result.current;
    path.current = `/app/virtual-lab/${LAB}/${OTHER_PROJECT}/logbook/${LOG}`;
    rerender();
    expect(result.current).toBe(shown);
  });

  it('has no project when it starts on a path that is not a logbook', () => {
    path.current = `/app/virtual-lab/${LAB}/${PROJECT}/data`;
    const { result } = renderRoute();
    expect(result.current.project).toBeNull();
  });
});
