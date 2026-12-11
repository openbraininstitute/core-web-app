import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { describe, expect, it } from 'vitest';

import { AdminTabs } from '@/admin/shared/admin-tabs';
import { PageHeader } from '@/admin/shared/page-header';

import type { UrlUpdateEvent } from 'nuqs/adapters/testing';

function setup(searchParams: string, hidden = false) {
  const updates: UrlUpdateEvent[] = [];
  render(
    <NuqsTestingAdapter
      searchParams={searchParams}
      hasMemory
      onUrlUpdate={(event) => updates.push(event)}
    >
      <AdminTabs
        resets={['page', 'status']}
        tabs={[
          { key: 'overview', label: 'Overview', content: 'overview content' },
          { key: 'usage', label: 'Usage', content: 'usage content', hidden },
          { key: 'journal', label: 'Journal', content: 'journal content' },
        ]}
      />
    </NuqsTestingAdapter>
  );
  return { lastUrl: () => updates.at(-1)?.searchParams.toString() };
}

describe('AdminTabs', () => {
  it('opens the tab the URL names, with its filters', () => {
    setup('?tab=usage&status=open');
    expect(screen.getByText('usage content')).toBeInTheDocument();
  });

  it("drops the last tab's params when the tab changes", async () => {
    const { lastUrl } = setup('?tab=usage&status=open&page=3&other=kept');
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Journal' }), { button: 0 });

    await waitFor(() => expect(lastUrl()).toBe('tab=journal&other=kept'));
  });

  it('leaves out a hidden tab', () => {
    setup('', true);
    expect(screen.queryByRole('tab', { name: 'Usage' })).toBeNull();
    expect(screen.getByRole('tab', { name: 'Journal' })).toBeInTheDocument();
  });
});

describe('PageHeader', () => {
  it('shows every page above this one in the breadcrumb', () => {
    render(
      <PageHeader
        title="CA1 microcircuit"
        parent={[
          { label: 'Virtual labs', href: '/app/admin/virtual-labs' },
          { label: 'Blue lab', href: '/app/admin/virtual-labs/lab-1' },
        ]}
      />
    );

    expect(screen.getByRole('link', { name: 'Virtual labs' })).toHaveAttribute(
      'href',
      '/app/admin/virtual-labs'
    );
    expect(screen.getByRole('link', { name: 'Blue lab' })).toHaveAttribute(
      'href',
      '/app/admin/virtual-labs/lab-1'
    );
  });
});
