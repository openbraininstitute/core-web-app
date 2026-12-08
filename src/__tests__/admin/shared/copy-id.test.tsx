import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DetailId } from '@/admin/shared/detail-list';
import { PageHeader } from '@/admin/shared/page-header';

const ID = '3f1c2a9e-8b7d-4c6e-9f10-2a3b4c5d6e7f';

describe('copying an id', () => {
  const writeText = vi.fn(() => Promise.resolve());
  const original = navigator.clipboard;

  beforeEach(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  });
  afterEach(() => {
    Object.defineProperty(navigator, 'clipboard', { value: original, configurable: true });
    writeText.mockClear();
  });

  it('copies a detail id from the icon beside it', async () => {
    render(<DetailId>{ID}</DetailId>);

    expect(screen.getByText(ID)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Copy ID' }));

    await waitFor(() => expect(writeText).toHaveBeenCalledWith(ID));
  });

  it('shows an icon-first ID button in the header and copies the full id', async () => {
    render(<PageHeader title="CA1 microcircuit" id={ID} />);

    const button = screen.getByRole('button', { name: 'Copy ID' });
    expect(button).toHaveTextContent(/^ID$/);
    expect(button.firstElementChild?.textContent).toBe('');
    fireEvent.click(button);

    await waitFor(() => expect(writeText).toHaveBeenCalledWith(ID));
  });

  it('has no ID button without an id', () => {
    render(<PageHeader title="Virtual labs" />);
    expect(screen.queryByRole('button', { name: 'Copy ID' })).toBeNull();
  });
});
