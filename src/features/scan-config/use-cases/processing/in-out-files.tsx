import { includes } from 'es-toolkit/compat';
import { useMemo } from 'react';

import { EntityTypeDict } from '@/api/entitycore/types/entity-type';
import { ActivityStatus, type TActivityStatus } from '@/api/entitycore/types/shared/activity';
import { AssetContentType, AssetLabel } from '@/api/entitycore/types/shared/global';
import { IoLayout } from '@/features/scan-config/components/shared/io-layout';
import { TaskIOFileItem } from '@/features/scan-config/components/shared/task-io-file-item';
import { useAutoSelectFileOnConfigChange } from '@/features/scan-config/components/shared/use-auto-select';
import {
  getEntityTypeTagLabel,
  ScanConfigCampaignOriginActionDict,
  type TScanConfigCampaignOriginActionDict,
} from '@/features/scan-config/helpers';
import { useGeneratedOutputs } from '@/features/scan-config/outputs/use-generated-outputs';
import {
  ActivityCustomFileRenderer,
  isAssetBackedFile,
  type TActivityCustomFile,
  type TAssetBackedFile,
  type TProcessingCampaignMeta,
} from '@/features/scan-config/types';
import {
  isTaskLogsFile,
  makeLogStreamFileDescriptors,
  makeTaskConfigurationFile,
  makeTaskLogsFile,
  prependLogStreamFile,
} from '@/features/task-logs-stream/descriptor';

import type { ITaskActivity } from '@/api/entitycore/types/entities/task-activity';
import type { ITaskConfig } from '@/api/entitycore/types/entities/task-config';

type TInOutFilesProps = {
  config: ITaskConfig<TProcessingCampaignMeta>;
  execStatus?: TActivityStatus;
  execution?: ITaskActivity;
  selectedFile?: TActivityCustomFile;
  onSelect: (file: TActivityCustomFile) => void;
  context: { virtualLabId: string; projectId: string };
  campaignOrigin: TScanConfigCampaignOriginActionDict;
  /** the workflow's name for each entity it generated; without one, a row shows the entity's own */
  outputName?: string;
  /** a finished run opens on what it generated rather than on its logs */
  opensOnResult?: boolean;
};

export function InOutFiles({
  config,
  execStatus,
  execution,
  selectedFile,
  onSelect,
  context,
  campaignOrigin,
  outputName,
  opensOnResult = false,
}: TInOutFilesProps) {
  const logStreamFiles = useMemo(
    () =>
      makeLogStreamFileDescriptors({
        configId: config.id,
        executionId: execution?.execution_id,
      }),
    [config.id, execution?.execution_id]
  );

  const { files: generatedFiles, isLoading } = useGeneratedOutputs({
    execution,
    context,
    pollingEnabled: campaignOrigin !== ScanConfigCampaignOriginActionDict.View,
  });

  const inputFiles: TAssetBackedFile[] = useMemo(() => {
    const files: TAssetBackedFile[] = config.assets.map((asset) => ({
      id: asset.id,
      entity: config,
      asset,
      renderer: ActivityCustomFileRenderer.Default,
    }));

    const circuit = generatedFiles.find(
      (file) => file.entity.type === EntityTypeDict.Circuit
    )?.entity;
    const sonata =
      circuit && 'assets' in circuit && Array.isArray(circuit.assets)
        ? circuit.assets.find((asset) => asset.label === AssetLabel.sonata_circuit)
        : undefined;
    if (circuit && sonata) {
      files.push({
        id: sonata.id,
        entity: circuit,
        asset: sonata,
        assetPath: 'circuit_config.json',
        enforcedRenderType: AssetContentType.json,
        renderer: ActivityCustomFileRenderer.Default,
      });
    }

    return prependLogStreamFile({
      file: logStreamFiles.input
        ? makeTaskConfigurationFile({ descriptor: logStreamFiles.input, config })
        : null,
      files,
    });
  }, [config, generatedFiles, logStreamFiles.input]);

  const outputAvailable =
    !!execStatus && includes([ActivityStatus.ERROR, ActivityStatus.DONE], execStatus);

  const outputFiles: TActivityCustomFile[] = useMemo(
    () =>
      prependLogStreamFile({
        file:
          logStreamFiles.output && execution
            ? makeTaskLogsFile({ descriptor: logStreamFiles.output, execution })
            : null,
        files: generatedFiles,
      }),
    [generatedFiles, execution, logStreamFiles.output]
  );

  const done = execStatus === ActivityStatus.DONE;
  const resultsFirst = useMemo(
    () =>
      opensOnResult && done
        ? [
            ...outputFiles.filter((file) => !isTaskLogsFile(file)),
            ...outputFiles.filter(isTaskLogsFile),
          ]
        : outputFiles,
    [done, opensOnResult, outputFiles]
  );
  useAutoSelectFileOnConfigChange({
    configId: config.id,
    selectedFile,
    inputFiles,
    outputFiles: resultsFirst,
    onSelect,
    resultReady: opensOnResult ? done : undefined,
    awaitingResult: opensOnResult && done && !!execution?.generated.length && isLoading,
  });

  return (
    <IoLayout
      showOutput={outputAvailable || logStreamFiles.showOutput}
      inputIsEmpty={inputFiles.length === 0}
      outputIsEmpty={generatedFiles.length === 0 && !isLoading && !logStreamFiles.output}
      inputItems={inputFiles.map((file) => (
        <TaskIOFileItem
          id={file.id ?? file.asset.id}
          selected={
            file.id
              ? file.id === selectedFile?.id
              : !!selectedFile &&
                isAssetBackedFile(selectedFile) &&
                file.asset.id === selectedFile.asset.id
          }
          key={file.id ?? file.asset.id}
          file={file}
          onSelect={onSelect}
          name={file.name}
        />
      ))}
      outputItems={outputFiles.map((file) => {
        const isEntity = file.renderer === ActivityCustomFileRenderer.MiniDetailView;
        const entityLabel = isEntity && file.dataType ? getEntityTypeTagLabel(file.dataType) : null;
        return (
          <TaskIOFileItem
            id={file.id}
            label={entityLabel ? <small className="uppercase">{entityLabel}</small> : undefined}
            selected={file.id === selectedFile?.id}
            key={file.id}
            file={file}
            name={(isEntity && outputName) || file.name}
            onSelect={onSelect}
          />
        );
      })}
    />
  );
}
