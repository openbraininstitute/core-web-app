'use client';

import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

import { KeptGridSlot } from '@/features/circuit-nodes/components/kept-table';
import { GridKeeperContext } from '@/features/circuit-nodes/components/kept-table-context';
import {
  defaultVisibleColumnSet,
  NodesGrid,
  withNewColumnsOn,
} from '@/features/circuit-nodes/components/nodes-grid';

import type { ReactNode } from 'react';
import type { TKeptGridProps } from '@/features/circuit-nodes/components/kept-table-context';

/**
 * One nodes table for the views under it, kept mounted while they come and go.
 * Each view shows its grid through it and gives it room, so the next view over
 * the same cells - another report, another simulation - takes the grid over as
 * it stands, its rows, scroll, sort and columns, rather than building one anew.
 * A view still loading can give it room too, so the table stays while the plot
 * above it is read.
 */
export function NodesTableKeeper({ children }: { children: ReactNode }) {
  // Made on the client: the server has no document to make it in.
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    const box = document.createElement('div');
    box.className = 'flex h-full min-h-0 flex-col';
    setNode(box);
  }, []);
  const [shown, setShown] = useState<{ session: string; props: TKeptGridProps } | null>(null);
  const show = useCallback((session: string, props: TKeptGridProps) => {
    setShown((previous) =>
      previous?.session === session && sameProps(previous.props, props)
        ? previous
        : { session, props }
    );
  }, []);
  const session = shown?.session ?? null;
  const keeper = useMemo(() => (node ? { node, session, show } : null), [node, session, show]);
  return (
    <GridKeeperContext.Provider value={keeper}>
      {children}
      {node &&
        shown &&
        createPortal(<GridWithColumns key={shown.session} {...shown.props} />, node)}
    </GridKeeperContext.Provider>
  );
}

/**
 * A view's nodes grid: shown through the page's keeper where there is one, and
 * drawn in place where there is not. `session` names the cells it reads.
 */
export function KeptNodesGrid({ session, ...props }: TKeptGridProps & { session: string }) {
  const keeper = useContext(GridKeeperContext);
  // Before paint, so the kept grid takes these props in the frame that shows it.
  useLayoutEffect(() => {
    keeper?.show(session, props);
  });
  if (!keeper) return <GridWithColumns {...props} />;
  return <KeptGridSlot node={keeper.node} />;
}

/** The grid with the columns chosen on it: every one at first, and any that come after. */
function GridWithColumns(props: TKeptGridProps) {
  const { columns } = props;
  const names = columns.map((c) => c.name).join('\n');
  const [visible, setVisible] = useState(() => defaultVisibleColumnSet(columns));
  const [shownNames, setShownNames] = useState(names);
  if (shownNames !== names) {
    setShownNames(names);
    setVisible(withNewColumnsOn(columns, new Set(shownNames.split('\n')), visible));
  }
  return <NodesGrid {...props} visibleColumns={visible} onVisibleColumnsChange={setVisible} />;
}

function sameProps(a: TKeptGridProps, b: TKeptGridProps): boolean {
  const keys = Object.keys(a) as (keyof TKeptGridProps)[];
  return keys.length === Object.keys(b).length && keys.every((key) => Object.is(a[key], b[key]));
}
