/**
 * @file Keeps one table alive while you move between the views of a circuit.
 *
 * Say you scroll down to row 5,000 and then open another report. A new table would take time to
 * build, and you would lose your place. So we build no new table. We take the one on screen and
 * move it into the new view, with its scroll, sort and columns as you left them.
 *
 * A view that is still loading can show that table too. For that reason this file has no AG Grid
 * code: a loading view must stay light.
 *
 * @example
 * // shows the table you already had, or a spinner when there is none yet
 * <KeptTablePlaceholder session={session} fallback={<Spin />} />
 */

'use client';

import { useContext, useLayoutEffect, useRef } from 'react';

import {
  GridKeeperContext,
  MatrixKeeperContext,
} from '@/features/circuit-nodes/components/kept-table-context';
import { tablePaneTitle } from '@/features/circuit-nodes/types';

import type { ReactNode } from 'react';

/** The grid's scroll offsets, kept while it is out of the page, which loses them. */
const scrolls = new WeakMap<HTMLElement, { top: number; left: number }>();
const VERTICAL = '.ag-body-viewport';
const HORIZONTAL = ['.ag-center-cols-viewport', '.ag-body-horizontal-scroll-viewport'];

/**
 * Room for the kept grid, or the kept matrix. Views that show the same cells share one grid: when
 * the view changes, the grid's own element moves into the next view's room, with its scroll, and is
 * not built again. This file has no AG Grid code, so a view that still loads can give the grid room
 * too.
 */
export function KeptGridSlot({ node }: { node: HTMLDivElement }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const slot = ref.current;
    if (!slot) return;
    slot.appendChild(node);
    const scroll = scrolls.get(node);
    if (scroll) {
      const vertical = node.querySelector(VERTICAL);
      if (vertical) vertical.scrollTop = scroll.top;
      for (const selector of HORIZONTAL) {
        const horizontal = node.querySelector(selector);
        if (horizontal) horizontal.scrollLeft = scroll.left;
      }
    }
    return () => {
      scrolls.set(node, {
        top: node.querySelector(VERTICAL)?.scrollTop ?? 0,
        left: node.querySelector(HORIZONTAL[0])?.scrollLeft ?? 0,
      });
      // The next view's room may have taken it already.
      if (node.parentElement === slot) slot.removeChild(node);
    };
  }, [node]);
  return <div ref={ref} className="flex h-full min-h-0 flex-col" />;
}

/**
 * Where a view's grid goes while it is not ready: the kept grid as it stands,
 * when it reads `session` (any session, when that is not known yet), else
 * `fallback`.
 */
export function KeptNodesGridPlaceholder({
  session,
  fallback,
}: {
  session?: string;
  fallback: ReactNode;
}) {
  const keeper = useContext(GridKeeperContext);
  if (!keeper?.session || (session !== undefined && keeper.session !== session)) return fallback;
  return <KeptGridSlot node={keeper.node} />;
}

/**
 * Where a report view's table goes while it is not ready: the kept matrix while that is up,
 * over `session` where it is given, else the kept nodes grid, else `fallback`.
 */
export function KeptTablePlaceholder({
  session,
  fallback,
}: {
  session?: string;
  fallback: ReactNode;
}) {
  const keeper = useContext(MatrixKeeperContext);
  if (keeper?.session && (session === undefined || keeper.session === session)) {
    return <KeptGridSlot node={keeper.node} />;
  }
  return <KeptNodesGridPlaceholder session={session} fallback={fallback} />;
}

/** The title of a loading view's table pane. */
export function useKeptTableTitle(): string {
  const keeper = useContext(MatrixKeeperContext);
  return tablePaneTitle(keeper?.session ? 'connectivity' : 'nodes');
}
