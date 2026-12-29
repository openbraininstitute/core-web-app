import { parseAsBoolean, useQueryState } from 'nuqs';

const REGION_WORLD_PARAM = 'region_world';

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
