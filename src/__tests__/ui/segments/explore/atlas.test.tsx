import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

/** The Data atlas shows a retry when its viewer fails to load, and the retry loads it. */

const VIEWER = '@/features/brain-atlas-viewer';

// the test build of React has no `ViewTransition`; Next ships its own React build that has it
vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  ViewTransition: ({ children }: { children: React.ReactNode }) => children,
}));

afterEach(() => {
  vi.doUnmock(VIEWER);
  vi.resetModules();
});

describe('Atlas', () => {
  it('shows the load failure, then the loader and the viewer after Try again', async () => {
    vi.doMock(VIEWER, () => {
      throw new Error('chunk gone');
    });
    const { Atlas } = await import('@/ui/segments/explore/atlas');
    const { container } = render(<Atlas>region</Atlas>);

    await screen.findByText('The 3D atlas could not load.');

    vi.doUnmock(VIEWER);
    vi.doMock(VIEWER, () => ({
      AtlasViewer: ({ children }: { children: React.ReactNode }) => (
        <div data-testid="atlas-viewer">{children}</div>
      ),
    }));
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(screen.queryByText('The 3D atlas could not load.')).toBeNull();
    expect(container.querySelector('.ant-spin')).not.toBeNull();
    await waitFor(() => expect(screen.getByTestId('atlas-viewer').textContent).toBe('region'));
  });
});
