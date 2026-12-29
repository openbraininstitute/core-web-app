import { useAtomValue } from 'jotai';
import { useEffect, useMemo, useRef, useState } from 'react';

import { nwbArrayBufferAtomFamily } from '@/features/ephys-viewer/atoms';
import { createLoadableAtom, LoadableState } from '@/utils/jotai-loadable';

import { IonChannelRecordingParser } from '../ion-channel-recording-parser';

import type { IElectricalCellRecording } from '@/api/entitycore/types/entities/electrical-cell-recording';
import type { ISimulationResult } from '@/api/entitycore/types/entities/simulation-result';
import type { WorkspaceContext } from '@/types/common';

type UseTraceArgs = {
  resource: IElectricalCellRecording | ISimulationResult;
  ctx?: WorkspaceContext;
};

export default function useTrace({
  resource,
  ctx,
}: UseTraceArgs): [IonChannelRecordingParser | null, Error | null, boolean] {
  const nwbAtom = useMemo(
    () => createLoadableAtom(nwbArrayBufferAtomFamily({ entity: resource, ctx })),
    [ctx, resource]
  );
  const nwb = useAtomValue(nwbAtom);

  const [trace, setTrace] = useState<IonChannelRecordingParser | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const initialized = useRef<boolean>(false);
  const traceRef = useRef<IonChannelRecordingParser | null>(null);

  const nwbArrayBuffer = nwb.state === LoadableState.HasData ? nwb.data : null;
  const loading = nwb.state === LoadableState.Loading;

  useEffect(() => {
    if (nwb.state === LoadableState.HasError) {
      setError(nwb.error as Error);
    }
  }, [nwb]);

  useEffect(() => {
    if (initialized.current || !nwbArrayBuffer) {
      return;
    }

    initialized.current = true;

    IonChannelRecordingParser.create(resource.id, nwbArrayBuffer)
      .then((t) => {
        setError(null);
        traceRef.current = t;
        setTrace(t);
      })
      .catch((e) => {
        setError(e);
      });

    return () => {
      traceRef.current?.destroy();
      initialized.current = false;
    };
  }, [nwbArrayBuffer, resource]);

  return [trace, error, loading];
}
