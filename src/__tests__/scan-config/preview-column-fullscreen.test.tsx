import { render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { expect, test, vi } from 'vitest';

import { useSceneTablePane } from '@/features/circuit-viewer/scene-table-pane';
import { PreviewColumn } from '@/features/scan-config/template/preview-column';
import { StackedSplit } from '@/features/spike-viewer/types';

// The scene as the real one takes the host's pane: it claims it, then draws its table there.
function SceneWithTable({
  onFullscreenRoot,
}: {
  onFullscreenRoot: (root: HTMLElement | null) => void;
}) {
  const pane = useSceneTablePane();
  const claim = pane?.claim;
  useEffect(() => claim?.(), [claim]);
  const fullscreenRoot = pane?.fullscreenRoot ?? null;
  useEffect(() => onFullscreenRoot(fullscreenRoot), [fullscreenRoot, onFullscreenRoot]);
  return (
    <>
      <p>3D scene</p>
      {pane?.target ? createPortal(<p>nodes table</p>, pane.target) : null}
    </>
  );
}

test('a boxed column goes full screen with the scene and its table pane, not its resize handle', async () => {
  const onFullscreenRoot = vi.fn();
  render(
    <PreviewColumn
      boxed
      split={StackedSplit.Isolated}
      edge={{ gridRef: { current: null }, onDrag: vi.fn(), onReset: vi.fn() }}
    >
      <SceneWithTable onFullscreenRoot={onFullscreenRoot} />
    </PreviewColumn>
  );

  const table = await screen.findByText('nodes table');
  await waitFor(() => expect(onFullscreenRoot).toHaveBeenLastCalledWith(expect.any(HTMLElement)));
  const root: HTMLElement = onFullscreenRoot.mock.lastCall?.[0];
  expect(root.contains(screen.getByText('3D scene'))).toBe(true);
  expect(root.contains(table)).toBe(true);
  // The resize handle sits beside the panes, outside what goes full screen.
  const [handle] = root.parentElement?.children ?? [];
  expect(handle).toBeDefined();
  expect(handle).not.toBe(root);
  expect(root.contains(handle)).toBe(false);
});

test('an unboxed column hands the scene no pane, so the scene keeps its own full screen', () => {
  const onFullscreenRoot = vi.fn();
  render(
    <PreviewColumn boxed={false}>
      <SceneWithTable onFullscreenRoot={onFullscreenRoot} />
    </PreviewColumn>
  );

  expect(screen.getByText('3D scene')).toBeTruthy();
  expect(onFullscreenRoot).toHaveBeenLastCalledWith(null);
});
