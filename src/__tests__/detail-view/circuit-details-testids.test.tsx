import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { DerivationTypeDictionary } from '@/api/entitycore/types/entities/derivation';
import { ViewVariant } from '@/constants';
import { EntityCoreFields } from '@/entity-configuration/definitions/fields-defs/enums';
import { DetailViewSectionsDict } from '@/entity-configuration/definitions/types';
import Tabs, { Tab } from '@/ui/molecules/tabbed-page';
import { Field } from '@/ui/segments/detail-view/overview/field';
import { CircuitRecursiveGrid } from '@/ui/segments/explore/circuit/elements/circuit-recursive-grid';
import { RelatedCircuits } from '@/ui/segments/explore/circuit/elements/related-circuits';
import { Derived } from '@/ui/segments/explore/circuit/elements/related-circuits/derived';
import DetailMenu from '@/ui/segments/explore/detail-menu';

import type { ComponentProps, ReactNode } from 'react';
import type { ICircuit } from '@/api/entitycore/types/entities/circuit';

const h = vi.hoisted(() => ({
  expansion: null as null | { renderDetail: (row: unknown) => ReactNode },
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/app/virtual-lab/lab/project/data/view/circuit/c1/overview',
  useSearchParams: () => new URLSearchParams('a=1'),
  useParams: () => ({ virtualLabId: 'lab', projectId: 'project' }),
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('@/features/data-grid/presets/in-memory-grid', () => ({
  InMemoryGrid: (props: { expansion?: { renderDetail: (row: unknown) => ReactNode } }) => {
    h.expansion = props.expansion ?? null;
    return <div data-testid="in-memory-grid-stub" />;
  },
}));

vi.mock('@/api/entitycore/queries/model/circuit', () => ({
  getCircuit: vi.fn(async () => ({ id: 'root-1', name: 'Root', sub_circuits: [] })),
}));

vi.mock('@/ui/segments/explore/circuit/use-hierarchy', () => ({
  useHierarchyAllLevels: () => ({
    isLoading: false,
    derived: [],
    derivedFrom: [
      {
        derivationType: 'circuit_extraction',
        circuit: { id: 'parent-1', name: 'Parent', sub_circuits: [] },
      },
    ],
  }),
}));

describe('details page tabs', () => {
  it('names each tab after its section and keeps it a link', () => {
    render(
      <DetailMenu
        sections={[
          DetailViewSectionsDict.Overview,
          DetailViewSectionsDict.Analysis,
          DetailViewSectionsDict.RelatedPublications,
          DetailViewSectionsDict.RelatedArtifacts,
        ]}
      />
    );

    for (const [section, name] of [
      ['overview', 'Overview'],
      ['analysis', 'Analysis'],
      ['related-publications', 'Related publications'],
      ['related-artifacts', 'Related artifacts'],
    ]) {
      const tab = screen.getByTestId(`data-view-tab-${section}`);
      expect(tab).toBe(screen.getByRole('link', { name }));
      expect(tab).toHaveAttribute('href', expect.stringContaining(`/${section}?a=1`));
    }
  });
});

describe('details page overview field', () => {
  it('keys a field by the field it shows', () => {
    render(<Field field={EntityCoreFields.CircuitRootCircuit} data={{ root_circuit_id: null }} />);

    const field = screen.getByTestId('metadata-field-root_circuit_id');
    expect(field).toHaveTextContent('Root circuit');
  });
});

describe('tabbed page', () => {
  it('marks a tab with its id only when it is given one', () => {
    render(
      <Tabs defaultMessage="none">
        <Tab label="One" testId="tab-one">
          first
        </Tab>
        <Tab label="Two">second</Tab>
      </Tabs>
    );

    expect(screen.getByRole('button', { name: 'One' })).toHaveAttribute('data-testid', 'tab-one');
    expect(screen.getByRole('button', { name: 'Two' })).not.toHaveAttribute('data-testid');
  });

  it('leaves the selection unexposed unless the caller asks for it', () => {
    render(
      <Tabs defaultMessage="none">
        <Tab label="One">first</Tab>
        <Tab label="Two">second</Tab>
      </Tabs>
    );

    expect(screen.getByRole('button', { name: 'One' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('button', { name: 'Two' })).not.toHaveAttribute('aria-current');
  });

  it('reports which tab is selected when the caller asks for it', () => {
    render(
      <Tabs defaultMessage="none" exposeSelection>
        <Tab label="One">first</Tab>
        <Tab label="Two">second</Tab>
      </Tabs>
    );

    expect(screen.getByRole('button', { name: 'One' })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('button', { name: 'Two' })).not.toHaveAttribute('aria-current');

    fireEvent.click(screen.getByRole('button', { name: 'Two' }));

    expect(screen.getByRole('button', { name: 'One' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('button', { name: 'Two' })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('button', { name: 'Two' })).not.toHaveAttribute('aria-pressed');
  });
});

describe('related circuits', () => {
  const circuit = { id: 'c1', name: 'Circuit', root_circuit_id: 'root-1' } as unknown as ICircuit;

  it('marks the root and derived-from choices and shows which one is selected', async () => {
    render(<RelatedCircuits circuit={circuit} />);

    const root = screen.getByTestId('related-circuits-tab-root');
    const parent = screen.getByTestId('related-circuits-tab-derived-from');
    expect(root).toBe(screen.getByRole('button', { name: 'Root circuit' }));
    expect(parent).toBe(screen.getByRole('button', { name: 'Derived from' }));
    expect(root).toHaveAttribute('aria-current', 'true');
    expect(parent).not.toHaveAttribute('aria-current');
    expect(screen.queryByRole('button', { name: 'Parent circuit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Subcircuits' })).not.toBeInTheDocument();

    fireEvent.click(parent);

    expect(screen.getByTestId('related-circuits-tab-root')).not.toHaveAttribute('aria-current');
    expect(screen.getByTestId('related-circuits-tab-derived-from')).toHaveAttribute(
      'aria-current',
      'true'
    );
  });

  it('marks the grid of the root circuit once it has loaded', async () => {
    render(<RelatedCircuits circuit={circuit} />);

    const grid = await screen.findByTestId('related-circuits-grid');
    expect(within(grid).getByTestId('in-memory-grid-stub')).toBeInTheDocument();
  });

  it('marks the grid of the circuit it was derived from', async () => {
    render(<RelatedCircuits circuit={circuit} />);

    fireEvent.click(screen.getByTestId('related-circuits-tab-derived-from'));

    const grid = await screen.findByTestId('related-circuits-grid');
    expect(within(grid).getByTestId('in-memory-grid-stub')).toBeInTheDocument();
    expect(screen.getAllByTestId('related-circuits-grid')).toHaveLength(1);
  });

  it('labels each derived circuits table with its derivation type', () => {
    render(
      <Derived
        variant={ViewVariant.Light}
        groups={[
          { derivationType: DerivationTypeDictionary.CircuitExtraction, circuits: [] },
          { derivationType: DerivationTypeDictionary.CircuitCustomization, circuits: [] },
        ]}
      />
    );

    expect(screen.getByText('Extracted from this circuit')).toBeInTheDocument();
    expect(screen.getByText('Customized from this circuit')).toBeInTheDocument();
    expect(screen.getAllByTestId('in-memory-grid-stub')).toHaveLength(2);
  });
});

describe('circuit recursive grid test id', () => {
  const props: ComponentProps<typeof CircuitRecursiveGrid> = {
    circuits: [
      {
        id: 'a',
        name: 'A',
        sub_circuits: [{ id: 'a1', name: 'A1', sub_circuits: [] }],
      } as unknown as ICircuit,
    ],
    dataType: 'circuit' as ComponentProps<typeof CircuitRecursiveGrid>['dataType'],
  };

  it('puts the id on the top level only', () => {
    render(<CircuitRecursiveGrid {...props} testId="top-grid" />);
    expect(screen.getAllByTestId('top-grid')).toHaveLength(1);

    render(h.expansion?.renderDetail(props.circuits?.[0]));

    expect(screen.getAllByTestId('top-grid')).toHaveLength(1);
    expect(document.querySelectorAll('[data-grid-level="1"]')).toHaveLength(1);
    expect(document.querySelector('[data-grid-level="1"]')).not.toHaveAttribute('data-testid');
  });

  it('adds no attribute when no id is given', () => {
    render(<CircuitRecursiveGrid {...props} />);

    expect(document.querySelector('[data-grid-level="0"]')).not.toHaveAttribute('data-testid');
  });
});
