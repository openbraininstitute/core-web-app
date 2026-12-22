import { errorMessage } from '@/utils/error';
import { logWarn } from '@/utils/logger';

import { GpuError } from './engine/protocol';

import type { HybridParams } from './engine/hybrid';
import type { MeshResult } from './engine/mesher';
import type { BuildOptions, MeshPool } from './engine/pool';

export type GpuStatus = { adapter: string } | { adapter: null; reason: string };

/** For the session: the first viewer to build asks the workers, and a GPU that fails once stays off. */
let gpuSession: GpuStatus | null = null;

export const sessionGpu = () => gpuSession;

export async function gpuStatus(pool: MeshPool): Promise<GpuStatus> {
  if (gpuSession) return gpuSession;
  try {
    const adapter = await pool.probeGpu();
    gpuSession = adapter
      ? { adapter }
      : { adapter: null, reason: 'WebGPU is not available in this browser' };
  } catch (e) {
    // The pool was dropped, not the GPU: the next viewer asks again.
    if (pool.isDisposed) throw e;
    // There is WebGPU, but the device cannot build the shaders.
    gpuSession = turnGpuOff(e);
  }
  return gpuSession;
}

function turnGpuOff(reason: unknown): GpuStatus {
  // The first line: a compiler's message can go on with an excerpt of the source.
  const why = errorMessage(reason).split('\n')[0];
  logWarn(`GPU mesher turned off: ${why}`);
  gpuSession = { adapter: null, reason: `GPU turned off: ${why}` };
  return gpuSession;
}

/**
 * On the GPU where the session has one and it is wanted, and on the CPU where it fails. Null if a later build or load
 * superseded it.
 */
export async function buildMesh(
  pool: MeshPool,
  params: HybridParams,
  gpuFound: GpuStatus,
  useGpu: boolean,
  options: BuildOptions
): Promise<{ result: MeshResult; backend: string } | null> {
  let gpu = gpuFound;
  if (useGpu && gpu.adapter !== null) {
    try {
      const result = await pool.build(params, { ...options, backend: 'gpu' });
      if (!result) return null;
      if (result.stats.defects === 0) return { result, backend: `GPU (${gpu.adapter})` };
      // The GPU did not give shared samples the same value everywhere: this device cannot be used.
      gpu = turnGpuOff(`${result.stats.defects} open quads`);
      pool.releaseGpu();
    } catch (e) {
      if (pool.isDisposed) return null;
      // Only the GPU's own failures turn it off for the session; any other error gets one try on the CPU.
      if (e instanceof GpuError) {
        gpu = turnGpuOff(e);
        pool.releaseGpu();
      } else logWarn(`GPU build failed, building on the CPU: ${errorMessage(e)}`);
    }
  }
  const result = await pool.build(params, { ...options, backend: 'cpu' });
  if (!result) return null;
  if (gpu.adapter === null) return { result, backend: `CPU (${gpu.reason})` };
  return { result, backend: useGpu ? 'CPU' : 'CPU (GPU switched off)' };
}
