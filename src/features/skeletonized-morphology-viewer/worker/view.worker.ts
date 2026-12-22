/** Reads a spiny morphology pack's view part and its full spines; lives as long as the 3D view. */
import * as Comlink from 'comlink';

import { loadDraco } from '@/features/entities/em-cell-mesh/viewer/engine/load-draco';

import { SPINY_PACK_CACHE } from '../pack/read-part';
import { createViewApi } from './view-api';

Comlink.expose(createViewApi(SPINY_PACK_CACHE, loadDraco));
