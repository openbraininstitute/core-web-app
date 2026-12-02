import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { GridLoader, GridLoaderOverlay } from '@/features/data-grid/react/grid-loader';

describe('grid loader test id', () => {
  it('marks the loading indicator and keeps its text', () => {
    render(<GridLoader />);

    expect(screen.getByTestId('data-grid-loading')).toHaveTextContent('Loading entities');
  });

  it('marks the loading indicator for a named listing', () => {
    render(<GridLoader label="circuits" />);

    expect(screen.getByTestId('data-grid-loading')).toHaveTextContent(/^Loading circuits$/);
  });

  it('marks the overlay the grid shows', () => {
    render(<GridLoaderOverlay label="simulations" />);

    expect(screen.getByTestId('data-grid-loading')).toHaveTextContent('Loading simulations');
  });
});
