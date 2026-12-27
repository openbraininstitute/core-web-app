'use client';

import { useServerInsertedHTML } from 'next/navigation';

const MOVE_UP =
  "document.head.prepend(...document.querySelectorAll('link~#antd-cssinjs,body #antd-cssinjs'))";

/** Puts the antd styles the server wrote above the app's own, where they are when the browser draws the page. */
export function AntdStylesFirst() {
  useServerInsertedHTML(() => (
    <script
      // biome-ignore lint/security/noDangerouslySetInnerHtml: our own script, with no user input in it
      dangerouslySetInnerHTML={{ __html: MOVE_UP }}
    />
  ));

  return null;
}
