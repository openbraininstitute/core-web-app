import { beforeEach, describe, expect, it, vi } from 'vitest';

const post = vi.fn();

vi.mock('@/api/one/utils', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/one/utils')>()),
  obioneApi: async () => ({ post }),
}));
vi.mock('@/api/entitycore/utils', () => ({
  getEntityCoreContext: () => ({ headers: {} }),
}));

import { generateScanConfigCampaign } from '@/api/one/scan-config';
import { ScanConfigGenerationError, ScanConfigGenerationStep } from '@/api/one/utils';

const COUNT = '/declared/scan_config/grid-scan-coordinate-count';

function respond(count: number) {
  post.mockImplementation(async (path: string) => (path === COUNT ? count : 'campaign-1'));
}

const generate = (expectedCoordinateCount?: number) =>
  generateScanConfigCampaign({
    ctx: { virtualLabId: 'lab', projectId: 'project' },
    config: { scan_type: 'coupled' },
    generatedApiUrl: '/generated/circuit-simulation-scan-config-generate-grid',
    expectedCoordinateCount,
  });

describe('generateScanConfigCampaign', () => {
  beforeEach(() => post.mockReset());

  it('generates when the count is the one expected', async () => {
    respond(3);
    await expect(generate(3)).resolves.toBe('campaign-1');
  });

  it('generates whatever the count when none is expected', async () => {
    respond(9);
    await expect(generate()).resolves.toBe('campaign-1');
  });

  it('stops before generating when obi-one counts other configurations', async () => {
    respond(9);
    const error = await generate(3).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ScanConfigGenerationError);
    expect(error).toMatchObject({
      step: ScanConfigGenerationStep.CoordinateCount,
      message: 'The coupled scan should make 3 configurations, but the service counts 9.',
    });
    expect(post).toHaveBeenCalledTimes(1);
  });
});
