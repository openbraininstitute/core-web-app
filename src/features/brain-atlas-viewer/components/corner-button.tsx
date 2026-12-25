import { Button } from '@/ui/molecules/button';
import { cn } from '@/utils/css-class';

import type { ComponentProps } from 'react';

export function CornerButton({ className, ...props }: ComponentProps<typeof Button>) {
  return (
    <Button
      type="button"
      rounded
      variant="icon"
      size="sm"
      className={cn(
        'bg-(--brain-pane)/70 p-0 text-(--brain-ink) hover:text-(--brain-accent) focus-visible:ring-(--brain-accent)/60',
        className
      )}
      {...props}
    />
  );
}
