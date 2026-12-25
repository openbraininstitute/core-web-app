import { cn } from '@/utils/css-class';

export function BrainUnavailable({ className }: { className?: string }) {
  return (
    <p
      role="alert"
      data-testid="brain-unavailable"
      className={cn(
        'flex h-full items-center justify-center p-4 text-center text-sm text-balance',
        className
      )}
    >
      The 3D brain could not be shown
    </p>
  );
}
