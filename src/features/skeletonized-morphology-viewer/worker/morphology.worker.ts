/** Reads and measures a spiny morphology pack's morphology part, then is terminated. */
import * as Comlink from 'comlink';

import { SPINY_PACK_CACHE } from '../pack/read-part';
import { createMorphologyApi } from './morphology-api';

Comlink.expose(createMorphologyApi(SPINY_PACK_CACHE));
