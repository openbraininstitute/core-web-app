import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PageBoundary } from '@/app/page-boundary';

const route = vi.hoisted(() => ({ path: '/' }));

vi.mock('next/navigation', () => ({ usePathname: () => route.path }));

const PROJECT_HOME = '/app/virtual-lab/lab/project';

function Counter() {
  const [count, setCount] = useState(0);
  return (
    <button type="button" onClick={() => setCount(count + 1)}>
      {count}
    </button>
  );
}

const page = () => (
  <PageBoundary>
    <Counter />
  </PageBoundary>
);

describe('PageBoundary', () => {
  beforeEach(() => {
    route.path = '/';
  });

  it.each([
    '/',
    '/app/virtual-lab/sync',
    '/app/documentation',
  ])('keeps a boundary above %s', (path) => {
    route.path = path;
    expect(renderToString(page())).toMatch(/^<!--\$-->/);
  });

  it.each([PROJECT_HOME, `${PROJECT_HOME}/data`])('has no boundary above %s', (path) => {
    route.path = path;
    expect(renderToString(page())).toMatch(/^<button/);
  });

  it.each([
    ['/app/virtual-lab/sync', PROJECT_HOME],
    [PROJECT_HOME, '/app/documentation'],
  ])('keeps the page mounted on a move from %s to %s', (from, to) => {
    route.path = from;
    const { rerender } = render(page());
    fireEvent.click(screen.getByRole('button'));
    route.path = to;
    rerender(page());
    expect(screen.getByRole('button')).toHaveTextContent('1');
  });
});
