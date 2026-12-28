/**
 * @file The upload forms, one for each kind of data you can upload.
 *
 * Someone who only looks at data should not download seven forms. So each form is in its own file
 * and loads when it is needed. It starts to load when the mouse is on the upload button.
 *
 * A form for a new kind of data goes in this list.
 *
 * @example
 * const form = ContributionForms[ExtendedEntitiesTypeDict.CellMorphology];
 * void form?.preload(); // the mouse is on the button: get the form ready
 */

'use client';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { preloadable } from '@/utils/preloadable';

import type { EntityCoreObjectTypes } from '@/api/entitycore/types';
import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';

interface IContributionFormProps {
  sessionId: string;
  onCreateSuccess?: (entity: EntityCoreObjectTypes) => Promise<void>;
  onClose: () => void;
}

type TContributionForm = ReturnType<typeof preloadable<IContributionFormProps>>;

/**
 * The upload form of each entity type that has one, each in a file of its own. The upload button
 * loads the form of its type once the pointer or the keyboard is on it.
 */
export const ContributionForms: Partial<Record<TExtendedEntitiesTypeDict, TContributionForm>> = {
  [ExtendedEntitiesTypeDict.CellMorphology]: preloadable(() =>
    import('@/ui/segments/contribute/cell-morphology').then((m) => m.CellMorphology)
  ),
  [ExtendedEntitiesTypeDict.ElectricalCellRecording]: preloadable(() =>
    import('@/ui/segments/contribute/electrical-cell-recording').then(
      (m) => m.ElectricalCellRecording
    )
  ),
  [ExtendedEntitiesTypeDict.ExperimentalNeuronDensity]: preloadable(() =>
    import('@/ui/segments/contribute/experimental-neuron-density').then(
      (m) => m.ExperimentalNeuronDensity
    )
  ),
  [ExtendedEntitiesTypeDict.ExperimentalBoutonDensity]: preloadable(() =>
    import('@/ui/segments/contribute/experimental-bouton-density').then(
      (m) => m.ExperimentalBoutonDensity
    )
  ),
  [ExtendedEntitiesTypeDict.ExperimentalSynapsesPerConnection]: preloadable(() =>
    import('@/ui/segments/contribute/synapses-per-connection').then(
      (m) => m.ExperimentalSynapsesPerConnection
    )
  ),
  [ExtendedEntitiesTypeDict.EMCellMesh]: preloadable(() =>
    import('@/ui/segments/contribute/em-cell-mesh').then((m) => m.EMCellMesh)
  ),
  [ExtendedEntitiesTypeDict.AnalysisNotebookTemplate]: preloadable(() =>
    import('@/ui/segments/contribute/analysis-notebook-template').then(
      (m) => m.AnalysisNotebookTemplate
    )
  ),
};
