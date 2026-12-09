import { fireEvent, render, screen, within } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import {
  DownloadPanel,
  downloadPanelCircuitAtom,
} from '@/ui/segments/explore/circuit/elements/download-panel';
import { NetworkConfigItem } from '@/ui/segments/explore/circuit/elements/download-panel/config-item';
import EntireCircuitExport from '@/ui/segments/explore/circuit/elements/download-panel/entire-circuit-export';
import {
  buildNetworksConfig,
  NODES_SHOW_TYPE,
} from '@/ui/segments/explore/circuit/elements/download-panel/helpers';

import type {
  ICircuit,
  SonataCircuitConfigNetworks,
} from '@/api/entitycore/types/entities/circuit';
import type { ConfigItemProps } from '@/ui/segments/explore/circuit/elements/download-panel/config-item';

vi.mock('next/navigation', () => ({
  useParams: () => ({ virtualLabId: 'lab', projectId: 'project' }),
}));

vi.mock('@/components/notification', () => ({
  useAppNotification: () => ({ error: vi.fn() }),
}));

vi.mock('@/ui/segments/explore/circuit/elements/download-panel/components-config', () => ({
  default: () => null,
}));
vi.mock('@/ui/segments/explore/circuit/elements/download-panel/connectivity-matrices', () => ({
  default: () => null,
}));
vi.mock('@/ui/segments/explore/circuit/elements/download-panel/network-morphology-config', () => ({
  default: () => null,
}));

const CIRCUIT = { id: 'circuit-1', name: 'Extracted circuit', assets: [] } as unknown as ICircuit;

type Item = ConfigItemProps['items'][number];

function networkItem(
  title: string,
  subItems: Item['subItems'],
  mimeType = 'h5',
  path = `networks/${title}`
): Item {
  return {
    asset: { path, size: 10, name: title, last_modified: '' },
    title,
    mimeType,
    subItems,
  } as unknown as Item;
}

const DEFAULT_ITEM_PROPS = {
  name: 'Nodes',
  description: null,
  count: 1,
  mimeType: 'h5',
  showType: null,
  showPrefix: null,
  items: [],
  downloadConfig: {
    entityId: 'circuit-1',
    assetConfigId: 'asset-1',
    context: { virtualLabId: 'lab', projectId: 'project' },
  },
} as unknown as ConfigItemProps;

function renderItem(props: Partial<ConfigItemProps>) {
  render(<NetworkConfigItem {...DEFAULT_ITEM_PROPS} {...(props as ConfigItemProps)} />);
}

describe('download panel test ids', () => {
  it('marks the full circuit row on the element that already carried the header id', () => {
    render(<EntireCircuitExport circuit={CIRCUIT} />);

    const row = screen.getByTestId('circuit-download-full-circuit');
    expect(row).toHaveAttribute('id', 'download-header');
    expect(row).toHaveTextContent('Download full circuit');
  });

  it('marks the close button of the panel and closes it', () => {
    const store = createStore();
    store.set(downloadPanelCircuitAtom, CIRCUIT);
    render(
      <Provider store={store}>
        <DownloadPanel />
      </Provider>
    );

    const panel = screen.getByTestId('circuit-download-panel');
    const close = within(panel).getByTestId('circuit-download-panel-close');
    expect(close).toHaveAccessibleName('Close');

    fireEvent.click(close);
    expect(screen.queryByTestId('circuit-download-panel')).toBeNull();
  });
});

describe('download panel file rows', () => {
  it('marks each listed file with its name', () => {
    renderItem({
      name: 'Connectivity matrices',
      items: [networkItem('connectivity_matrix.h5', null), networkItem('nodes.h5', null)],
      count: 2,
    });

    const files = screen.getAllByTestId('circuit-download-file');
    expect(files.map((file) => file.getAttribute('data-file-name'))).toEqual([
      'connectivity_matrix.h5',
      'nodes.h5',
    ]);
    expect(within(files[0]).getByText('connectivity_matrix.h5')).toBeInTheDocument();
  });

  it('tells two files with the same name apart by their path', () => {
    renderItem({
      items: [
        networkItem('nodes.h5', null, 'h5', 'networks/nodes/cortex/nodes.h5'),
        networkItem('nodes.h5', null, 'h5', 'networks/nodes/thalamus/nodes.h5'),
      ],
      count: 2,
    });

    const files = screen.getAllByTestId('circuit-download-file');
    expect(files.map((file) => file.getAttribute('data-file-name'))).toEqual([
      'nodes.h5',
      'nodes.h5',
    ]);
    expect(files.map((file) => file.getAttribute('data-file-path'))).toEqual([
      'networks/nodes/cortex/nodes.h5',
      'networks/nodes/thalamus/nodes.h5',
    ]);
  });

  it('marks a node population line with its name and keeps the text', () => {
    renderItem({
      showType: 'nodes',
      showPrefix: 'Node populations:',
      items: [
        networkItem('nodes.h5', [
          { title: 'cortex', type: 'biophysical' },
          { title: 'ext_S1', type: 'virtual' },
        ]),
      ],
    });

    const lines = screen.getAllByTestId('circuit-download-node-population');
    expect(lines.map((line) => line.getAttribute('data-population'))).toEqual(['cortex', 'ext_S1']);
    expect(lines[0]).toHaveTextContent('Node populations: cortex (biophysical nodes)');
    expect(lines[1]).toHaveTextContent('Node populations: ext_S1 (virtual nodes)');
  });

  it('leaves edge populations without the node population id', () => {
    renderItem({
      name: 'Edges',
      showType: null,
      showPrefix: 'Edge populations:',
      items: [networkItem('edges.h5', [{ title: 'cortex__cortex', type: 'chemical' }])],
    });

    expect(screen.getByText(/Edge populations: cortex__cortex/)).toBeInTheDocument();
    expect(screen.queryByTestId('circuit-download-node-population')).toBeNull();
    expect(screen.getByTestId('circuit-download-file')).toHaveAttribute(
      'data-file-name',
      'edges.h5'
    );
  });
});

describe('download panel sections built from a circuit config', () => {
  const networks: SonataCircuitConfigNetworks = {
    nodes: [{ nodes_file: 'networks/nodes.h5', populations: { cortex: { type: 'biophysical' } } }],
    edges: [
      { edges_file: 'networks/edges.h5', populations: { cortex__cortex: { type: 'chemical' } } },
    ],
  };

  type NetworkSection = ReturnType<typeof buildNetworksConfig>[keyof ReturnType<
    typeof buildNetworksConfig
  >];

  function renderSection(name: string, section: NetworkSection) {
    render(
      <NetworkConfigItem
        {...(DEFAULT_ITEM_PROPS as ConfigItemProps)}
        name={name}
        count={section.count}
        showType={section.showType}
        showPrefix={section.showPrefix}
        items={section.items as unknown as ConfigItemProps['items']}
      />
    );
  }

  it('marks the nodes section and not the edges section', () => {
    const config = buildNetworksConfig(networks, {});

    expect(config.nodes.showType).toBe(NODES_SHOW_TYPE);
    expect(config.edges.showType).toBeNull();
  });

  it('puts the node population id on node populations only', () => {
    const config = buildNetworksConfig(networks, {});

    renderSection('Edges', config.edges);
    expect(screen.queryByTestId('circuit-download-node-population')).toBeNull();

    renderSection('Nodes', config.nodes);
    const lines = screen.getAllByTestId('circuit-download-node-population');
    expect(lines.map((line) => line.getAttribute('data-population'))).toEqual(['cortex']);
    expect(lines[0]).toHaveTextContent('Node populations: cortex (biophysical nodes)');
  });
});
