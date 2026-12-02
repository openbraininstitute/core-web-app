'use client';

import { CloseOutlined } from '@ant-design/icons';
import { Button } from 'antd';
import kebabCase from 'es-toolkit/compat/kebabCase';
import sum from 'es-toolkit/compat/sum';
import { saveAs } from 'file-saver';
import { atom, useAtom, useAtomValue, useSetAtom } from 'jotai';
import { useEffect } from 'react';
import { useHotkeys } from 'react-hotkeys-hook';

import { DownloadIcon } from '@/components/icons';
import ComponentsConfig from '@/ui/segments/explore/circuit/elements/download-panel/components-config';
import ConnectivityMatrices from '@/ui/segments/explore/circuit/elements/download-panel/connectivity-matrices';
import EntireCircuitExport from '@/ui/segments/explore/circuit/elements/download-panel/entire-circuit-export';
import {
  fileCounterAtom,
  updateFileCounterAtom,
} from '@/ui/segments/explore/circuit/elements/download-panel/helpers';
import NetworkAndMorphologyConfig from '@/ui/segments/explore/circuit/elements/download-panel/network-morphology-config';
import { cn } from '@/utils/css-class';

import type { ICircuit } from '@/api/entitycore/types/entities/circuit';

export const downloadPanelCircuitAtom = atom<ICircuit | null>(null);

export function DownloadPanel() {
  const [circuit, setCircuit] = useAtom(downloadPanelCircuitAtom);
  const fileCounter = useAtomValue(fileCounterAtom(circuit?.id!));
  const updateFileCounter = useSetAtom(updateFileCounterAtom(circuit?.id!));
  const allFilesCount = fileCounter ? sum(Object.values(fileCounter)) : null;

  const onClose = () => {
    setCircuit(null);
    updateFileCounter(null);
  };

  useHotkeys('Escape', onClose);
  useEffect(() => () => setCircuit(null), [setCircuit]);

  const onDownloadMetadata = () => {
    if (!circuit) return;
    const blob = new Blob([JSON.stringify(circuit, null, 2)], { type: 'application/json' });
    saveAs(blob, `${kebabCase(circuit.name) || circuit.id}-metadata.json`);
  };

  if (!circuit) return null;
  return (
    <div className="relative w-full">
      {/** biome-ignore lint/a11y/useSemanticElements: it contains button inside */}
      {/** biome-ignore lint/a11y/useKeyWithClickEvents: no need for keydown/up */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Close download panel mask"
        onClick={onClose}
        className={cn(
          'fixed top-0 left-0 z-80 h-screen w-screen bg-black transition-opacity duration-500',
          circuit ? 'opacity-50' : 'pointer-events-none opacity-0'
        )}
      />
      <div
        data-testid="circuit-download-panel"
        className={cn(
          'bg-primary-9 primary-scrollbar fixed top-0 right-0 z-100 flex h-full min-h-screen w-[50svw] shrink-0 flex-col space-y-4 overflow-x-hidden overflow-y-auto',
          circuit ? 'block' : 'hidden'
        )}
      >
        <div className="bg-primary-9 sticky top-0 z-20 mb-2 flex items-center justify-between gap-4 px-8 py-6">
          <span className="text-primary-6 flex items-baseline gap-2 text-lg font-bold">
            Download files{' '}
            <small className="text-primary-2 text-base font-light">
              Total files: {allFilesCount}
            </small>
          </span>
          <button
            type="button"
            onClick={onClose}
            data-testid="circuit-download-panel-close"
            className="hover:bg-neutral-1/10 rounded-md px-2 py-1 text-white!"
            aria-label="Close"
          >
            <CloseOutlined />
          </button>
        </div>
        <EntireCircuitExport circuit={circuit} />
        <div className="bg-primary-8 mx-8 mt-4 flex flex-row items-start justify-between gap-3 rounded-md p-8 shadow-xs">
          <div className="w-3/4 hyphens-auto">
            <div className="text-xl font-bold tracking-wide text-white uppercase">Metadata</div>
            <p className="text-primary-2 text-sm leading-normal font-light hyphens-auto">
              Stand-alone JSON file with the circuit&apos;s metadata.
            </p>
          </div>
          <div className="text-primary-1 flex flex-row items-center gap-x-3 font-semibold">
            <div>json</div>
            <Button
              type="link"
              htmlType="button"
              className="border-primary-6 flex items-center justify-center rounded-none border border-solid text-white! hover:text-white! [&_.ant-btn-icon]:text-white!"
              aria-label="Download metadata"
              title="Download metadata"
              icon={<DownloadIcon className="text-white!" />}
              onClick={onDownloadMetadata}
            />
          </div>
        </div>
        <div className="border-primary-7 text-primary-4 mx-8 my-8 border-y border-solid py-4 text-xl font-bold tracking-wide uppercase">
          Download components only
        </div>
        <div className="flex w-full flex-col gap-y-12 px-8 pb-10">
          <ConnectivityMatrices key="connectivity-metrics-content" circuit={circuit} />
          <NetworkAndMorphologyConfig key="network-and-morphology-content" circuit={circuit} />
          <ComponentsConfig key="components-content" circuit={circuit} />
        </div>
      </div>
    </div>
  );
}
