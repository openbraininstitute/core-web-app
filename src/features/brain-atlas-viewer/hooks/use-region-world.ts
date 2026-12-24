import { parseAsBoolean, useQueryState } from 'nuqs';

const REGION_WORLD_PARAM = 'region_world';

/** Whether the selected region's world is open; the browser's back button closes it. */
export function useRegionWorld() {
  const [isOpen, setIsOpen] = useQueryState(
    REGION_WORLD_PARAM,
    parseAsBoolean.withDefault(false).withOptions({ history: 'push', shallow: true })
  );
  return {
    isOpen,
    open: () => void setIsOpen(true),
    close: () => void setIsOpen(null),
  };
}
