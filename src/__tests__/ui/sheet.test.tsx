import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Sheet } from '@/ui/molecules/sheet';

describe('Sheet', () => {
  it('shows its kind, title, extras, actions and body when open, and closes from its button', () => {
    const onClose = vi.fn();
    render(
      <Sheet
        open
        onClose={onClose}
        kind="Job"
        title="CA1 50-cell simulation"
        titleExtra={<button type="button">Copy ID</button>}
        actions={<button type="button">Refund</button>}
      >
        <p>Job details</p>
      </Sheet>
    );

    expect(screen.getByText('Job')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'CA1 50-cell simulation' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy ID' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Refund' })).toBeInTheDocument();
    expect(screen.getByText('Job details')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders nothing while closed', () => {
    render(
      <Sheet open={false} onClose={() => {}} title="Job">
        <p>Job details</p>
      </Sheet>
    );
    expect(screen.queryByText('Job details')).toBeNull();
  });
});
