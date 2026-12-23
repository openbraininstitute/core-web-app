import { ActivitiesSkeleton } from '@/ui/segments/project/activities/activities-skeleton';

export default function Loading() {
  return (
    <div className="flex h-full flex-col gap-6 pr-1.5">
      <ActivitiesSkeleton />
    </div>
  );
}
