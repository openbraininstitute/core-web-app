import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ViewVariant } from '@/constants';
import { EmptyInline } from '@/ui/molecules/feedback-card';

describe('EmptyInline', () => {
  it('shows the message and the detail line', () => {
    render(<EmptyInline message="No simulations available" detail="Start one to see it here." />);

    expect(screen.getByText('No simulations available')).toBeInTheDocument();
    expect(screen.getByText('Start one to see it here.')).toBeInTheDocument();
  });

  it.each([
    [ViewVariant.Default, 'text-white/70'],
    [ViewVariant.Light, 'text-neutral-4'],
  ])('uses the muted text colour of the %s variant', (variant, textClass) => {
    render(<EmptyInline message="No related publications found" variant={variant} />);

    expect(screen.getByText('No related publications found').parentElement).toHaveClass(textClass);
  });
});
