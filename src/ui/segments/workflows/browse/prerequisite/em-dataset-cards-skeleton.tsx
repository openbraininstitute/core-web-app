import range from 'es-toolkit/compat/range';

import { Card } from '@/ui/molecules/card';
import { Skeleton } from '@/ui/molecules/skeleton';

export function EmDatasetCardsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 px-2 py-4 sm:grid-cols-2 lg:grid-cols-4">
      {range(8).map((card) => (
        <Card key={card} className="h-54 animate-pulse bg-gray-50">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-full rounded-full bg-gray-200" />
            <Skeleton className="h-4 w-2/3 rounded-full bg-gray-200" />
            <Skeleton className="h-26 w-full rounded-md bg-gray-200" />
          </div>
        </Card>
      ))}
    </div>
  );
}
