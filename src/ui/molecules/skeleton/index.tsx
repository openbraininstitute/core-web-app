import { cn } from '@/utils/css-class';

function Skeleton({
  className,
  active = true,
  as: Tag = 'div',
  ...props
}: React.ComponentProps<'div'> & {
  active?: boolean;
  as?: 'div' | 'span';
}) {
  return (
    <Tag
      data-slot="skeleton"
      className={cn('rounded-md bg-gray-200', className, {
        'animate-pulse': active,
      })}
      {...props}
    />
  );
}

function SkeletonLine({
  className,
  boneClassName,
}: {
  className?: string;
  boneClassName?: string;
}) {
  return (
    <span className={cn('box-content flex h-[1lh] items-center', className)}>
      <Skeleton as="span" className={cn('block h-[0.7em] rounded-full', boneClassName)} />
    </span>
  );
}

export { Skeleton, SkeletonLine };
