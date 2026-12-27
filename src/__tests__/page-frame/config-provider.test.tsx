import { ServerInsertedHTMLContext } from 'next/dist/shared/lib/server-inserted-html.shared-runtime';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { ConfigProvider } from '@/config';

import type { ReactNode } from 'react';
import type { ClientConfig } from '@/config';

const config = { ROOT_ROUTE: '/app/virtual-lab' } as ClientConfig;

describe('ConfigProvider', () => {
  it('gives the settings script to the document once', () => {
    const inserts: Array<() => ReactNode> = [];
    renderToString(
      <ServerInsertedHTMLContext.Provider value={(insert) => inserts.push(insert)}>
        <ConfigProvider config={config}>page</ConfigProvider>
      </ServerInsertedHTMLContext.Provider>
    );

    expect(inserts).toHaveLength(1);
    expect(renderToString(inserts[0]())).toBe(
      '<script>window.__ENV__={"ROOT_ROUTE":"/app/virtual-lab"};</script>'
    );
    expect(inserts[0]()).toBeNull();
  });
});
