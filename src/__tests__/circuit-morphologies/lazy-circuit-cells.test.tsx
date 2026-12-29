import { act, render, screen } from '@testing-library/react';
import { ErrorBoundary } from 'react-error-boundary';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { CircuitCellsProps } from '@/features/circuit-viewer/morphologies/circuit-cells';

const CELLS = '@/features/circuit-viewer/morphologies/circuit-cells';
const PROPS = { defaultColor: '#2b5cd9' } as CircuitCellsProps;

async function lazy(cells: () => object | Promise<object>) {
  vi.resetModules();
  const factory = vi.fn(cells);
  vi.doMock(CELLS, factory);
  const [component, loader] = await Promise.all([
    import('@/features/circuit-viewer/morphologies/lazy-circuit-cells'),
    import('@/features/circuit-viewer/morphologies/load-circuit-cells'),
  ]);
  return { ...component, ...loader, factory };
}

afterEach(() => {
  vi.doUnmock(CELLS);
  vi.restoreAllMocks();
});

describe('LazyCircuitCells', () => {
  it("shows the spinner until the cells' code is in, then the cells", async () => {
    let arrive = (_module: object) => {};
    const { LazyCircuitCells } = await lazy(
      () =>
        new Promise<object>((resolve) => {
          arrive = resolve;
        })
    );
    render(<LazyCircuitCells {...PROPS} />);
    expect((await screen.findByRole('status')).textContent).toContain('Loading visualization');
    arrive({
      CircuitCells: ({ defaultColor }: CircuitCellsProps) => <p>cells in {defaultColor}</p>,
    });
    expect(await screen.findByText('cells in #2b5cd9')).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('hands the failure to the page where the code cannot be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { LazyCircuitCells } = await lazy(() => Promise.reject(new Error('no code')));
    render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <LazyCircuitCells {...PROPS} />
      </ErrorBoundary>
    );
    expect(await screen.findByText('failed')).toBeTruthy();
  });

  it('has the code fetched ahead', async () => {
    const { preloadCircuitCells, factory } = await lazy(() => ({ CircuitCells: () => null }));
    expect(factory).not.toHaveBeenCalled();
    await act(async () => preloadCircuitCells());
    await vi.waitFor(() => expect(factory).toHaveBeenCalledTimes(1));
  });
});
