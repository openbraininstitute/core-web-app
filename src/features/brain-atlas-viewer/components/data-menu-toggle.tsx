import { MenuOutlined } from '@ant-design/icons';
import { useAtom } from 'jotai';
import { useEffect } from 'react';

import { isDataMenuHiddenAtom } from '@/features/brain-atlas-viewer/atoms';
import { CornerButton } from '@/features/brain-atlas-viewer/components/corner-button';
import { DATA_MENU_ID } from '@/features/brain-atlas-viewer/constants';

export function DataMenuToggle({ className }: { className?: string }) {
  const [isHidden, setIsHidden] = useAtom(isDataMenuHiddenAtom);

  useEffect(() => () => setIsHidden(false), [setIsHidden]);

  return (
    <CornerButton
      data-testid="atlas-data-menu-toggle"
      aria-label={isHidden ? 'Show the data menu' : 'Hide the data menu'}
      aria-expanded={!isHidden}
      aria-controls={DATA_MENU_ID}
      onClick={() => setIsHidden(!isHidden)}
      className={className}
    >
      <MenuOutlined className="text-base" />
    </CornerButton>
  );
}
