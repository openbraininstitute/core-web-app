import { ServerInsertedHTMLContext } from 'next/dist/shared/lib/server-inserted-html.shared-runtime';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { AntdStylesFirst } from '@/theme/antd-styles-first';

import type { ReactNode } from 'react';

function serverScript() {
  const inserts: Array<() => ReactNode> = [];
  renderToString(
    <ServerInsertedHTMLContext.Provider value={(insert) => inserts.push(insert)}>
      <AntdStylesFirst />
    </ServerInsertedHTMLContext.Provider>
  );
  return renderToString(inserts[0]()).replace(/<\/?script>/g, '');
}

function run(script: string, page: Document) {
  new Function('document', script)(page);
}

function pageOf({ head, body }: { head: string; body: string }) {
  const page = document.implementation.createHTMLDocument();
  page.head.innerHTML = head;
  page.body.innerHTML = body;
  return page;
}

const order = (page: Document) =>
  [...page.querySelectorAll('style, link')].map((element) => element.getAttribute('data-name'));

const APP_STYLES = '<link rel="stylesheet" data-name="app" />';
const antdStyles = (name: string) => `<style id="antd-cssinjs" data-name="${name}"></style>`;

describe('AntdStylesFirst', () => {
  it('moves the antd styles of the head and of the body above the app styles, in their order', () => {
    const page = pageOf({
      head: APP_STYLES + antdStyles('first'),
      body: `<div>${antdStyles('second')}</div>`,
    });

    run(serverScript(), page);

    expect(order(page)).toEqual(['first', 'second', 'app']);
    expect(page.body.querySelector('style')).toBeNull();
  });

  it('leaves the styles that are above the app styles already', () => {
    const page = pageOf({ head: antdStyles('first') + APP_STYLES, body: '' });

    run(serverScript(), page);

    expect(order(page)).toEqual(['first', 'app']);
  });
});
