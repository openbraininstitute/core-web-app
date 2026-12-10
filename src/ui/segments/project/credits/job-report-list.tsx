import { useApolloClient, useQuery } from '@apollo/client/react';
import { useCallback, useMemo } from 'react';

import {
  ProjectReportMembersDocument,
  ProjectUsageReportsDocument,
} from '@/api/workspace-manager/gql/graphql';
import { DEFAULT_PAGE_SMALL_SIZE } from '@/constants';
import { SimpleGrid } from '@/features/data-grid/presets/simple-grid';
import { ServiceSubtype } from '@/types/accounting';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { Card, CardContent } from '@/ui/molecules/card';
import { renderDateAndHour } from '@/util/date';
import { cn } from '@/utils/css-class';

import type { ProjectUsageReportsQuery } from '@/api/workspace-manager/gql/graphql';
import type { IGridDataSource, IGridPage } from '@/features/data-grid/core';
import type { ISimpleColumn } from '@/features/data-grid/presets/simple-grid';

type JobReport = NonNullable<
  NonNullable<ProjectUsageReportsQuery['project']>['usageReports']
>['items'][number];

const categoryLabel: Record<ServiceSubtype, string> = {
  [ServiceSubtype.Notebook]: 'Notebook',
  [ServiceSubtype.Mcp]: 'MCP sandbox',
  [ServiceSubtype.ResearchAgent]: 'Research agent',
  [ServiceSubtype.NeuronMeshSkeletonization]: 'Process data',
  [ServiceSubtype.IonChannelBuild]: 'Build',
  [ServiceSubtype.IonChannelSim]: 'Simulate',
  [ServiceSubtype.SingleCellBuild]: 'Build',
  [ServiceSubtype.SingleCellSim]: 'Simulate',
  [ServiceSubtype.SmallCircuitSim]: 'Simulate',
  [ServiceSubtype.Storage]: 'Storage',
  [ServiceSubtype.SynaptomeBuild]: 'Build',
  [ServiceSubtype.SynaptomeSim]: 'Simulate',
  // TODO: check if the following subtypes are still relevant and find better labels for them
  [ServiceSubtype.MlRetrieval]: 'ML',
  [ServiceSubtype.MlLlm]: 'ML',
  [ServiceSubtype.MlRag]: 'ML',

  [ServiceSubtype.SingleCellSimulation]: 'Simulate',
  [ServiceSubtype.PairCellSimulation]: 'Simulate',
  [ServiceSubtype.SmallMicrocircuitSimulation]: 'Simulate',
  [ServiceSubtype.MicrocircuitSimulation]: 'Simulate',
  [ServiceSubtype.RegionSimulation]: 'Simulate',
  [ServiceSubtype.SystemSimulation]: 'Simulate',
  [ServiceSubtype.WholeBrainSimulation]: 'Simulate',
  [ServiceSubtype.EM_SYNAPSE_MAPPING]: 'Build',
  [ServiceSubtype.CircuitExtraction]: 'Build',
  [ServiceSubtype.CircuitSimplification]: 'Build',
  [ServiceSubtype.Brian2CircuitSimulation]: 'Simulate',
  [ServiceSubtype.NestCircuitSimulation]: 'Simulate',
  [ServiceSubtype.EModelFeaturesExtraction]: 'Build',
  [ServiceSubtype.EModelOptimisation]: 'Build',
  [ServiceSubtype.EModelValidation]: 'Build',
  [ServiceSubtype.SynapseParameterizationSmall]: 'Build',
  [ServiceSubtype.SynapseParameterizationLarge]: 'Build',
  [ServiceSubtype.ExtracellularRecordingArrayBuild]: 'Build',
};

export function categoryRenderFn(subtype: string) {
  return categoryLabel[subtype as ServiceSubtype] ?? subtype;
}

const typeLabel: Record<ServiceSubtype, string> = {
  [ServiceSubtype.Notebook]: 'Notebook',
  [ServiceSubtype.Mcp]: 'MCP sandbox',
  [ServiceSubtype.ResearchAgent]: 'Research agent',
  [ServiceSubtype.NeuronMeshSkeletonization]: 'EM mesh skeletonization',
  [ServiceSubtype.IonChannelBuild]: 'Ion channel',
  [ServiceSubtype.IonChannelSim]: 'Ion channel',
  [ServiceSubtype.SingleCellBuild]: 'Single cell',
  [ServiceSubtype.SingleCellSim]: 'Single cell',
  [ServiceSubtype.SmallCircuitSim]: 'Small circuit',
  [ServiceSubtype.Storage]: 'Storage',
  [ServiceSubtype.SynaptomeBuild]: 'Synaptome',
  [ServiceSubtype.SynaptomeSim]: 'Synaptome',
  // TODO: check if the following subtypes are still relevant and find better labels for them
  [ServiceSubtype.MlRetrieval]: 'ML',
  [ServiceSubtype.MlLlm]: 'AI Assistant',
  [ServiceSubtype.MlRag]: 'ML',

  [ServiceSubtype.SingleCellSimulation]: 'Single: Single neuron + extrinsic connectivity',
  [ServiceSubtype.PairCellSimulation]:
    'Pair: Two connected neurons + intrinsic connectivity + extrinsic connectivity',
  [ServiceSubtype.SmallMicrocircuitSimulation]:
    'Small: Microcircuit (3-20 neurons) + intrinsic connectivity + extrinsic connectivity',
  [ServiceSubtype.MicrocircuitSimulation]:
    'Microcircuit: Any circuit larger than 20 neurons but not being a region, system, or whole-brain circuit',
  [ServiceSubtype.RegionSimulation]:
    'Region: Atlas-based continuous volume of an entire brain region or a set of continuous sub-regions',
  [ServiceSubtype.SystemSimulation]:
    'System: Non-continuous circuit consisting of at least two microcircuits/regions that are connected by inter-region connectivity',
  [ServiceSubtype.WholeBrainSimulation]: 'Circuit representing an entire brain',
  [ServiceSubtype.EM_SYNAPSE_MAPPING]: 'Electron microscopy circuit',
  [ServiceSubtype.CircuitExtraction]: 'Circuit extraction',
  [ServiceSubtype.CircuitSimplification]: 'Circuit simplification',
  [ServiceSubtype.Brian2CircuitSimulation]: 'Circuit (Brian2)',
  [ServiceSubtype.NestCircuitSimulation]: 'Circuit (NEST)',
  [ServiceSubtype.EModelFeaturesExtraction]: 'E-model feature extraction',
  [ServiceSubtype.EModelOptimisation]: 'E-model optimization',
  [ServiceSubtype.EModelValidation]: 'E-model validation',
  [ServiceSubtype.SynapseParameterizationSmall]: 'Circuit synaptic physiology',
  [ServiceSubtype.SynapseParameterizationLarge]: 'Circuit synaptic physiology',
  [ServiceSubtype.ExtracellularRecordingArrayBuild]: 'Extracellular recording array',
};

export function typeRenderFn(subtype: string) {
  return typeLabel[subtype as ServiceSubtype] ?? subtype;
}

function costRenderFn(amount: string) {
  const numericAmount = parseFloat(amount);
  const formattedAmount = Number.isNaN(numericAmount) ? amount : numericAmount.toFixed(2);
  return <span>{formattedAmount}</span>;
}

export function JobReportList() {
  const { virtualLabId, projectId } = useWorkspace();
  const client = useApolloClient();

  const { data: members } = useQuery(ProjectReportMembersDocument, {
    variables: { projectUuid: projectId },
  });

  // Server data source: the grid owns paging; each page is read through the Apollo cache.
  const dataSource = useMemo<IGridDataSource<JobReport>>(
    () => ({
      fetch: async (query): Promise<IGridPage<JobReport>> => {
        const { data } = await client.query({
          query: ProjectUsageReportsDocument,
          variables: {
            projectUuid: projectId,
            offset: (query.page - 1) * query.pageSize,
            limit: query.pageSize,
          },
        });
        const reports = data?.project?.usageReports;
        // null: accounting did not answer in time; the grid shows its error state
        if (!reports) throw new Error('The credit history is not available right now.');
        return { rows: reports.items, total: reports.totalCount };
      },
    }),
    [client, projectId]
  );

  const userRenderFn = useCallback(
    (userId: string) => {
      const user = members?.project?.members.items.find((m) => m.userId === userId);
      return user ? `${user.firstName} ${user.lastName}` : 'Unknown user';
    },
    [members]
  );

  const columns = useMemo<Array<ISimpleColumn<JobReport>>>(
    () => [
      {
        id: 'category',
        header: 'Category',
        getValue: (record) => categoryRenderFn(record.subtype),
      },
      {
        id: 'type',
        header: 'Type',
        getValue: (record) => typeRenderFn(record.subtype),
      },
      {
        id: 'user',
        header: 'Member',
        getValue: (record) => userRenderFn(record.userId),
      },
      {
        id: 'date',
        header: 'Date',
        renderCell: (record) => (record.startedAt ? renderDateAndHour(record.startedAt) : '-'),
      },
      {
        id: 'cost',
        header: 'Cost (Credits)',
        renderCell: (record) => costRenderFn(record.amount),
      },
    ],
    [userRenderFn]
  );

  return (
    <div className="mb-4 flex w-full flex-col items-start gap-2">
      <h3 className="text-primary-9 text-xl font-bold" data-testid="credits-history-heading">
        History
      </h3>
      <Card shadowless className={cn('w-full')} data-testid="credits-history">
        <CardContent>
          <SimpleGrid<JobReport>
            columns={columns}
            getRowId={(record) => record.jobId}
            pageSize={DEFAULT_PAGE_SMALL_SIZE}
            loadingLabel="history"
            serverSide={{
              dataSource,
              queryKey: ['project-job-reports', virtualLabId, projectId],
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}

export default JobReportList;
