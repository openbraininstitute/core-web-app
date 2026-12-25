import { FullscreenExitOutlined, FullscreenOutlined } from '@ant-design/icons';

import { CornerButton } from '@/features/brain-atlas-viewer/components/corner-button';

interface FullScreenProps {
  isFullScreen: boolean;
  onToggle: () => void;
}

export function FullScreen({ isFullScreen, onToggle }: FullScreenProps) {
  const Icon = isFullScreen ? FullscreenExitOutlined : FullscreenOutlined;
  return (
    <CornerButton
      data-testid="atlas-full-screen"
      aria-label={isFullScreen ? 'Exit full screen' : 'Full screen'}
      onClick={onToggle}
    >
      <Icon className="text-xl" />
    </CornerButton>
  );
}

export default FullScreen;
