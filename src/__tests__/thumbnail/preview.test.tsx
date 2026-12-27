import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PreviewThumbnail } from '@/features/thumbnail/preview';
import { makeQueryClient } from '@/query-provider/query-client';

import type { EntityCoreResource } from '@/api/entitycore/types/shared/global';

const getPreviewBlob = vi.hoisted(() => vi.fn());

vi.mock('@/api/thumbnail-svc', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/thumbnail-svc')>()),
  getPreviewBlob,
}));
vi.mock('@/ui/hooks/use-workspace', () => ({
  useWorkspace: () => ({ virtualLabId: 'lab', projectId: 'project' }),
}));

const NO_PICTURE = 'No thumbnail available';
const MORPHOLOGY = { id: 'neuron', type: 'cell_morphology' } as EntityCoreResource;

let scrollIntoView = () => {};

class OneObserver {
  constructor(callback: IntersectionObserverCallback) {
    const self = this as unknown as IntersectionObserver;
    this.observe = (target) => {
      scrollIntoView = () =>
        callback([{ target, isIntersecting: true, intersectionRatio: 1 } as never], self);
    };
  }
  thresholds = [0.2];
  observe: (target: Element) => void;
  unobserve() {}
  disconnect() {}
}

function thumbnail() {
  return (
    <QueryClientProvider client={makeQueryClient()}>
      <PreviewThumbnail entity={MORPHOLOGY} />
    </QueryClientProvider>
  );
}

const placeholder = () => document.querySelector('.ant-skeleton');

describe('PreviewThumbnail', () => {
  beforeEach(() => {
    vi.stubGlobal('IntersectionObserver', OneObserver);
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:picture' }));
  });

  afterEach(() => {
    getPreviewBlob.mockReset();
    vi.unstubAllGlobals();
  });

  it('shows a still placeholder until it is asked for, not that there is no picture', () => {
    expect(renderToString(thumbnail())).not.toContain(NO_PICTURE);

    render(thumbnail());

    expect(placeholder()).toBeInTheDocument();
    expect(placeholder()).not.toHaveClass('ant-skeleton-active');
    expect(screen.queryByText(NO_PICTURE)).not.toBeInTheDocument();
    expect(getPreviewBlob).not.toHaveBeenCalled();
  });

  it('loads the picture once it is on the screen', async () => {
    getPreviewBlob.mockResolvedValue(new Blob(['picture']));
    render(thumbnail());
    await waitFor(() => {
      scrollIntoView();
      expect(getPreviewBlob).toHaveBeenCalledOnce();
    });

    expect(await screen.findByRole('img', { name: 'img preview' })).toHaveAttribute(
      'src',
      'blob:picture'
    );
    expect(placeholder()).not.toBeInTheDocument();
  });

  it('says that there is no picture when the service has none', async () => {
    getPreviewBlob.mockRejectedValue(new Error('not found'));
    render(thumbnail());
    await waitFor(() => {
      scrollIntoView();
      expect(getPreviewBlob).toHaveBeenCalledOnce();
    });

    expect(await screen.findByText(NO_PICTURE)).toBeInTheDocument();
    expect(placeholder()).not.toBeInTheDocument();
  });
});
