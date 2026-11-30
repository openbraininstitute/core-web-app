import { createHelpRows } from '@/features/viewer-3d/chrome/menu-rows';

import { HELP } from '../help-text';

export const { HelpButton, HelpRow, ToggleRow, SliderRow } = createHelpRows(HELP);
