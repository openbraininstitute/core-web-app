import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ViewVariant } from '@/constants';
import { RelatedEntities } from '@/ui/segments/detail-view/related-artifacts/me-model';

import type { ReactNode } from 'react';
import type { IMEModel } from '@/api/entitycore/types/entities/me-model';

// the server build of @sentry/nextjs (what vitest resolves) has a pass-through ErrorBoundary
vi.mock('@sentry/nextjs', async (importOriginal) => {
  const { Component } = await import('react');
  class ErrorBoundary extends Component<
    { fallback: ReactNode; children: ReactNode },
    { failed: boolean }
  > {
    state = { failed: false };

    static getDerivedStateFromError() {
      return { failed: true };
    }

    render() {
      return this.state.failed ? this.props.fallback : this.props.children;
    }
  }
  return { ...(await importOriginal<object>()), ErrorBoundary };
});

vi.mock('@/features/entities/me-model/detail-view/simulation', () => ({
  default: () => <div data-testid="simulation-results" />,
}));

vi.mock('@/features/entities/me-model/detail-view/card-viewers/emodel-overview-card', () => ({
  default: () => <div data-testid="emodel-card" />,
}));

vi.mock('@/features/entities/me-model/detail-view/card-viewers/morphology-overview-card', () => ({
  default: () => {
    throw new TypeError("Cannot read properties of undefined (reading 'species')");
  },
}));

const memodel = {
  id: 'memodel-1',
  emodel: { id: 'emodel-1' },
  morphology: { id: 'morphology-1' },
  calibration_result: null,
} as unknown as IMEModel;

const context = { virtualLabId: 'vlab', projectId: 'proj' };

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ME-model related artifacts', () => {
  it('keeps the page when the morphology card fails', () => {
    render(<RelatedEntities memodel={memodel} context={context} variant={ViewVariant.Default} />);

    fireEvent.click(screen.getByRole('button', { name: 'Morphology' }));

    expect(screen.getByTestId('empty-inline')).toHaveTextContent(
      "Couldn't load the morphology of this ME-model"
    );
    expect(screen.getByRole('button', { name: 'Calibration result' })).toBeInTheDocument();
  });

  it('shows the e-model card when it renders', () => {
    render(<RelatedEntities memodel={memodel} context={context} variant={ViewVariant.Default} />);

    fireEvent.click(screen.getByRole('button', { name: 'E-model' }));

    expect(screen.getByTestId('emodel-card')).toBeInTheDocument();
    expect(screen.queryByTestId('empty-inline')).not.toBeInTheDocument();
  });
});
