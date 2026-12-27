// @vitest-environment node
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { createTable, ROWS } from './table-fixture';

describe('the list table on the server', () => {
  it('draws the header, every row and the column widths without a browser', () => {
    expect(typeof window).toBe('undefined');
    const { Table } = createTable({ selectionEnabled: true });

    const html = renderToString(<Table />);

    for (const { name } of ROWS) expect(html).toContain(name);
    expect(html).toContain('title="Species"');
    expect(html).toContain('grid-template-columns:48px minmax(220px, 2fr) 200px 140px 110px 90px');
    expect(html).toContain('--row-height:44px');
    expect(html).toContain('data-testid="data-grid-selection-a"');
  });

  it('draws the loading state', () => {
    const { Table } = createTable({ rows: [], loading: true, loadingLabel: 'activities' });

    const html = renderToString(<Table />);

    expect(html).toContain('data-testid="data-grid-loading"');
    expect(html).toContain('activities');
    expect(html).not.toContain('No entities to show');
  });
});
