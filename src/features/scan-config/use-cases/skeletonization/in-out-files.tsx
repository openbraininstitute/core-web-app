import { useQuery } from '@tanstack/react-query';
import { includes } from 'es-toolkit/compat';
import { useMemo } from 'react';

import { getCellMorphology } from '@/api/entitycore/queries/experimental/cell-morphology';
import {
  ActivityStatus,
  type TActivityStatus,
} from '@/api/entitycore/types/entities/task-activity';
import { IoLayout } from '@/features/scan-config/components/shared/io-layout';
import { TaskIOFileItem } from '@/features/scan-config/components/shared/task-io-file-item';
import { useAutoSelectFileOnConfigChange } from '@/features/scan-config/components/shared/use-auto-select';
import {
  ActivityCustomFileRenderer,
  type TActivityCustomFile,
  type TAssetBackedFile,
} from '@/features/scan-config/types';
import {
  makeLogStreamFileDescriptors,
  makeTaskConfigurationFile,
  makeTaskLogsFile,
  prependLogStreamFile,
} from '@/features/task-logs-stream/descriptor';
import { keyBuilderSkeletonizedMorphology } from '@/ui/use-query-keys/skeletonized-morphology';

import type { ITaskActivity } from '@/api/entitycore/types/entities/task-activity';
import type { ITaskConfig } from '@/api/entitycore/types/entities/task-config';
import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { TSkeletonizationTaskConfigMeta } from '@/entity-configuration/domain/processing/skeletonization-campaign';

type Props = {
  config: ITaskConfig<TSkeletonizationTaskConfigMeta>;
  execStatus?: TActivityStatus;
  execution?: ITaskActivity;
  selectedFile?: TActivityCustomFile;
  onSelect: (file: TActivityCustomFile) => void;
  context: { virtualLabId: string; projectId: string };
};

export function InOutFiles({
  config,
  execStatus,
  execution,
  selectedFile,
  onSelect,
  context,
}: Props) {
  const logStreamFiles = useMemo(
    () =>
      makeLogStreamFileDescriptors({
        configId: config.id,
        executionId: execution?.execution_id,
      }),
    [config.id, execution?.execution_id]
  );

  const inputFiles: TAssetBackedFile[] = useMemo(() => {
    const files: TAssetBackedFile[] = config.assets.map((asset) => ({
      entity: config,
      asset,
      renderer: ActivityCustomFileRenderer.Default,
    }));
    return prependLogStreamFile({
      file: logStreamFiles.input
        ? makeTaskConfigurationFile({ descriptor: logStreamFiles.input, config })
        : null,
      files,
    });
  }, [config, logStreamFiles.input]);

  const outputAvailable =
    !!execStatus && includes([ActivityStatus.ERROR, ActivityStatus.DONE], execStatus);

  const generatedMorphologies = execution?.generated ?? [];
  const { data: morphologies, isLoading } = useQuery({
    queryKey: keyBuilderSkeletonizedMorphology.generated({
      morphologyIds: generatedMorphologies.map((g) => g.id),
      virtualLabId: context.virtualLabId,
      projectId: context.projectId,
    }),
    queryFn: async () => {
      const results = await Promise.all(
        generatedMorphologies.map((gen) =>
          getCellMorphology({ id: gen.id, context }).catch(() => null)
        )
      );
      return results.filter((r) => r !== null);
    },
    enabled: generatedMorphologies.length > 0,
  });

  const morphologyFiles: TActivityCustomFile[] = useMemo(
    () =>
      (morphologies ?? []).map(
        (morphology) =>
          ({
            entity: morphology,
            name: morphology.name,
            dataType: morphology.type as TExtendedEntitiesTypeDict,
            renderer: ActivityCustomFileRenderer.MiniDetailView,
          }) as TActivityCustomFile
      ),
    [morphologies]
  );

  const logsFile = useMemo(
    () =>
      logStreamFiles.output && execution
        ? makeTaskLogsFile({ descriptor: logStreamFiles.output, execution })
        : null,
    [execution, logStreamFiles.output]
  );
  const outputFiles = useMemo(
    () => prependLogStreamFile<TActivityCustomFile>({ file: logsFile, files: morphologyFiles }),
    [logsFile, morphologyFiles]
  );

  // A finished run opens on its morphology, not its logs: nothing is picked while the morphology loads.
  const done = execStatus === ActivityStatus.DONE;
  const resultsFirst = useMemo(
    () => (done && logsFile ? [...morphologyFiles, logsFile] : outputFiles),
    [done, logsFile, morphologyFiles, outputFiles]
  );
  useAutoSelectFileOnConfigChange({
    configId: config.id,
    selectedFile,
    inputFiles,
    outputFiles: resultsFirst,
    onSelect,
    resultReady: done,
    awaitingResult: done && generatedMorphologies.length > 0 && isLoading,
  });

  return (
    <IoLayout
      showOutput={outputAvailable || logStreamFiles.showOutput}
      inputIsEmpty={inputFiles.length === 0}
      outputIsEmpty={outputFiles.length === 0 && !isLoading}
      inputItems={inputFiles.map((file) => (
        <TaskIOFileItem
          id={file.id ?? file.asset.id}
          selected={(file.id ?? file.asset.id) === selectedFile?.id}
          key={file.id ?? file.asset.id}
          file={file}
          onSelect={onSelect}
          name={file.name}
        />
      ))}
      outputItems={outputFiles.map((file) => (
        <TaskIOFileItem
          id={file.id ?? file.entity.id}
          selected={
            file.id ? file.id === selectedFile?.id : file.entity.id === selectedFile?.entity.id
          }
          key={file.id ?? file.entity.id}
          file={file}
          name={
            file.renderer === ActivityCustomFileRenderer.TaskLogsViewer
              ? file.name
              : 'Skeletonized morphology'
          }
          onSelect={onSelect}
        />
      ))}
    />
  );
}
