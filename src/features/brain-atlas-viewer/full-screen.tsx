import { FullscreenExitOutlined, FullscreenOutlined } from '@ant-design/icons';

interface FullScreenProps {
  isFullScreen: boolean;
  onToggle: () => void;
}

export function FullScreen({ isFullScreen, onToggle }: FullScreenProps) {
  return (
    <div className="absolute top-4 left-3 z-50 flex size-8 cursor-pointer items-center justify-center rounded-full bg-(--brain-pane)/70 text-(--brain-ink) hover:text-(--brain-accent)">
      {isFullScreen ? (
        <FullscreenExitOutlined className="text-xl" onClick={onToggle} />
      ) : (
        <FullscreenOutlined className="text-xl" onClick={onToggle} />
      )}
    </div>
  );
}

export default FullScreen;
