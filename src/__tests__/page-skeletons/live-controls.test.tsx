import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

import { PageSkeleton } from '@/features/page-skeletons/components/project-page-skeleton';

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useParams: () => ({}),
  usePathname: () => '/',
  useRouter: () => ({}),
  useSearchParams: () => new URLSearchParams(),
}));

it.each([
  '',
  'team',
  'credits',
  'activities',
  'quick-access/data',
  'tutorials',
  'ai-assistants/claude',
  'data',
  'data/browse/entity/cell-morphology',
  'data/view/cell-morphology/id',
  'data/view/simulation-campaign/id',
  'data/view/skeletonization-campaign/id',
  'workflows',
  'workflows/build/new/memodel-build-campaign',
  'workflows/build/new/em-synapse-mapping-campaign',
  'workflows/build/configure/memodel-build-campaign/id',
  'workflows/simulate/configure/memodel/id',
  'notebooks',
  'notebooks/view/analysis-notebook-template/id',
  'reports',
  'reports/obi-showcase/slug',
  'learn',
  'logbook',
  'logbook/log-1',
  'course',
])('shows nothing to click or fill in while "%s" loads', (path) => {
  const page = document.createElement('div');
  page.innerHTML = renderToStaticMarkup(
    <PageSkeleton segments={path.split('/').filter(Boolean)} />
  );

  expect(page.childElementCount).toBeGreaterThan(0);
  expect(page.querySelectorAll('a[href], button:enabled, input:enabled')).toHaveLength(0);
});
