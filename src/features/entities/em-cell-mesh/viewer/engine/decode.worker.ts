/** Downloads the GLB into its cache and decodes it with Draco; terminated after, which frees Draco's memory. */
import * as Comlink from 'comlink';

import { GLB_CACHE } from './caches';
import { loadDraco } from './load-draco';
import { createDecodeApi } from './worker-apis';

Comlink.expose(createDecodeApi(loadDraco, GLB_CACHE));
