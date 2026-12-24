import { FullscreenExitOutlined, FullscreenOutlined } from '@ant-design/icons';

import { Button } from '@/ui/molecules/button';

interface FullScreenProps {
  isFullScreen: boolean;
  onToggle: () => void;
}

export function FullScreen({ isFullScreen, onToggle }: FullScreenProps) {
  const Icon = isFullScreen ? FullscreenExitOutlined : FullscreenOutlined;
  return (
    <Button
      type="button"
      rounded
      variant="icon"
      size="sm"
      data-testid="atlas-full-screen"
      aria-label={isFullScreen ? 'Exit full screen' : 'Full screen'}
      onClick={onToggle}
      className="absolute top-4 left-3 z-50 bg-(--brain-pane)/70 p-0 text-(--brain-ink) hover:text-(--brain-accent) focus-visible:ring-(--brain-accent)/60"
    >
      <Icon className="text-xl" />
    </Button>
  );
}

export default FullScreen;
