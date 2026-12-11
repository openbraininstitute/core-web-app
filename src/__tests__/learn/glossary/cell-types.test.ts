import { beforeEach, describe, expect, it, vi } from 'vitest';

const getMtypes = vi.fn();
const getEtypes = vi.fn();
vi.mock('@/api/entitycore/queries/annotations/mtype', () => ({ getMtypes }));
vi.mock('@/api/entitycore/queries/annotations/etype', () => ({ getEtypes }));
vi.mock('@/utils/logger', () => ({ logError: vi.fn() }));

const page = (labels: string[], total: number) => ({
  data: labels.map((label) => ({ id: label, pref_label: label, definition: `${label} text` })),
  pagination: { page: 1, page_size: 100, total_items: total },
});

describe('getGlossaryTerms', () => {
  beforeEach(() => {
    vi.resetModules();
    getMtypes.mockReset();
    getEtypes.mockReset();
  });

  it('adds a Cell entry each for the m-types and e-types, every page, A to Z, and keeps them', async () => {
    const hundred = Array.from({ length: 100 }, (_, i) => `L${String(i).padStart(3, '0')}`);
    getMtypes
      .mockResolvedValueOnce(page(['Zeta', ...hundred.slice(1)], 101))
      .mockResolvedValueOnce(page(['Alpha'], 101));
    getEtypes.mockResolvedValueOnce({
      data: [{ id: 'e1', pref_label: 'cADpyr', definition: '' }],
      pagination: { page: 1, page_size: 100, total_items: 1 },
    });
    const { getGlossaryTerms } = await import('@/features/learn/glossary/cell-types');

    const terms = await getGlossaryTerms();
    expect(terms).toHaveLength(18);
    const cells = terms.filter((t) => t.category === 'Cell');
    expect(cells.map((t) => t.id)).toEqual(['cell-e-type', 'cell-m-type']);
    const mtypes = cells[1].body[0].split('\n');
    expect(mtypes).toHaveLength(101);
    expect(mtypes[0]).toBe('- **Alpha**: Alpha text');
    expect(mtypes.at(-1)).toBe('- **Zeta**: Zeta text');
    expect(cells[0].body).toEqual(['- **cADpyr**: No description available.']);

    await getGlossaryTerms();
    expect(getMtypes).toHaveBeenCalledTimes(2);
  });

  it('shows the bundled terms when entitycore fails, and tries again next time', async () => {
    getMtypes.mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce(page(['L1'], 1));
    getEtypes.mockResolvedValue(page([], 0));
    const { getGlossaryTerms } = await import('@/features/learn/glossary/cell-types');

    expect(await getGlossaryTerms()).toHaveLength(16);
    expect(await getGlossaryTerms()).toHaveLength(18);
  });
});
