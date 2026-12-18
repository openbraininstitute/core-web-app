import { render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { expect, test, vi } from 'vitest';

import { useSceneTablePane } from '@/features/circuit-viewer/scene-table-pane';
import { PreviewColumn } from '@/features/scan-config/template/preview-column';
import { StackedSplit } from '@/features/spike-viewer/types';

const fixtures = vi.hoisted(() => ({ fullscreenRoot: null as HTMLElement | null }));

// The scene as the real one takes the host's pane: it claims it, then draws its table there.
function SceneWithTable() {
  const pane = useSceneTablePane();
  const claim = pane?.claim;
  useEffect(() => claim?.(), [claim]);
  fixtures.fullscreenRoot = pane?.fullscreenRoot ?? null;
  return (
    <>
      <p>3D scene</p>
      {pane?.target ? createPortal(<p>nodes table</p>, pane.target) : null}
    </>
  );
}

test('a boxed column goes full screen with the scene and its table pane, not its resize handle', async () => {
  const gridRef = { current: null };
  render(
    <PreviewColumn
      boxed
      split={StackedSplit.Isolated}
      edge={{ gridRef, onDrag: vi.fn(), onReset: vi.fn() }}
    >
      <SceneWithTable />
    </PreviewColumn>
  );

  const table = await screen.findByText('nodes table');
  await waitFor(() => expect(fixtures.fullscreenRoot).not.toBeNull());
  const root = fixtures.fullscreenRoot as HTMLElement;
  expect(root.contains(screen.getByText('3D scene'))).toBe(true);
  expect(root.contains(table)).toBe(true);
  // The resize handle sits beside the panes, outside what goes full screen.
  const [handle] = root.parentElement?.children ?? [];
  expect(handle).toBeDefined();
  expect(handle).not.toBe(root);
  expect(root.contains(handle)).toBe(false);
});

test('an unboxed column hands the scene no pane, so the scene keeps its own full screen', () => {
  render(
    <PreviewColumn boxed={false}>
      <SceneWithTable />
    </PreviewColumn>
  );

  expect(screen.getByText('3D scene')).toBeTruthy();
  expect(fixtures.fullscreenRoot).toBeNull();
});
