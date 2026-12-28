'use client';

/**
 * The sections of the detail pages, each in a file of its own: a page loads the ones it draws, not
 * all. Import a section from here, not from its feature, or every detail page loads it again.
 */

import dynamic from 'next/dynamic';

export const CellMorphologyViewer = dynamic(() =>
  import('@/features/entities/cell-morphology/detail-view').then((m) => m.CellMorphologyViewer)
);

export const Morphometrics = dynamic(() =>
  import('@/features/entities/cell-morphology/morphometrics').then((m) => m.Morphometrics)
);

export const CircuitDetailViewer = dynamic(() =>
  import('@/features/entities/circuit/detail-view').then((m) => m.CircuitDetailViewer)
);

export const EmCellMeshViewerCard = dynamic(() =>
  import('@/features/entities/em-cell-mesh/detail-view').then((m) => m.EmCellMeshViewerCard)
);

export const ElectrodeArrayImage = dynamic(() =>
  import('@/features/entities/extracellular-recording-array/array-image').then(
    (m) => m.ElectrodeArrayImage
  )
);

export const ElectrodeArrayViewer = dynamic(() =>
  import('@/features/entities/extracellular-recording-array/detail-view').then(
    (m) => m.ElectrodeArrayViewer
  )
);

export const MEModelDetails = dynamic(
  () => import('@/features/entities/neuron-simulation/elements/me-model-details')
);

export const SynaptomeDetails = dynamic(
  () => import('@/features/entities/neuron-simulation/elements/synaptome-details')
);

export const EFeatureExtractionResultPreview = dynamic(() =>
  import('@/ui/segments/mini-detail-view/previews/efeature-extraction-result-preview').then(
    (m) => m.EFeatureExtractionResultPreview
  )
);

export const ScanConfiguration = dynamic(() =>
  import('@/features/scan-config/container').then((m) => m.ScanConfigContainer)
);

export const ModelAnalysis = dynamic(() => import('@/features/model-analysis/explorer/container'));

export const CircuitOverview = dynamic(
  () => import('@/ui/segments/explore/circuit/elements/overview')
);

export const SimulationConfiguration = dynamic(
  () => import('@/components/simulate/SimulationDetails/configuration-tab')
);

export const SimulationResults = dynamic(
  () => import('@/components/simulate/SimulationDetails/recording-tab')
);

export const SynaptomeConfiguration = dynamic(
  () => import('@/features/entities/single-neuron-synaptome/detail-view/configuration')
);

export const SynapseGroupList = dynamic(
  () =>
    import(
      '@/features/entities/single-neuron-synaptome/detail-view/elements/list-synapses-configuration'
    )
);

export const WorkflowConfigView = dynamic(() =>
  import('@/features/scan-config/view/workflow-config-view').then((m) => m.WorkflowConfigView)
);

export const EModelRelatedEntities = dynamic(() =>
  import('@/ui/segments/detail-view/related-artifacts/e-model').then((m) => m.RelatedEntities)
);

export const IonChannelModelRelatedArtifacts = dynamic(() =>
  import('@/ui/segments/detail-view/related-artifacts/ion-channel-model').then(
    (m) => m.ICMRelatedArtifacts
  )
);

export const MEModelRelatedEntities = dynamic(() =>
  import('@/ui/segments/detail-view/related-artifacts/me-model').then((m) => m.RelatedEntities)
);

export const SynaptomeRelatedEntities = dynamic(() =>
  import('@/ui/segments/detail-view/related-artifacts/single-neuron-synaptome').then(
    (m) => m.RelatedEntities
  )
);

export const SynthesizedMorphologyRelatedEntities = dynamic(() =>
  import('@/ui/segments/detail-view/related-artifacts/synthesized-morphology').then(
    (m) => m.RelatedEntities
  )
);

export const RelatedCircuits = dynamic(() =>
  import('@/ui/segments/explore/circuit/elements/related-circuits').then((m) => m.RelatedCircuits)
);

export const RelatedPublications = dynamic(
  () => import('@/ui/segments/detail-view/related-publications')
);
