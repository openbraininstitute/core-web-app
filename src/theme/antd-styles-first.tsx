/**
 * @file Makes sure our own styles win over the styles of antd.
 *
 * When two CSS rules are equal, the last one wins. In a page that comes from the server, the antd
 * styles can be last, and then antd wins where it should not until the page is running. This moves
 * the antd styles to the top before the page is shown.
 *
 * Put it once in a page that the server draws with antd components.
 *
 * @example
 * <AntdStylesFirst />
 */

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
