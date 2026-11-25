
import React from 'react';
import { Skeleton } from "@/components/ui/skeleton";

const ChapterSkeleton = () => {
  return (
    <div className="border border-gray-200 rounded-lg p-6 h-96">
      <Skeleton className="h-10 w-4/5 mb-4" />
      <Skeleton className="h-6 w-3/5 mb-8" />
      <div className="space-y-4">
        {[...Array(4)].map((_, j) => (
          <div key={j} className="flex items-center justify-between">
            <Skeleton className="h-5 w-1/3" />
            <Skeleton className="h-5 w-10" />
          </div>
        ))}
      </div>
      <div className="mt-8">
        <Skeleton className="h-20 w-full" />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Skeleton className="h-6 w-full" />
        <Skeleton className="h-6 w-full" />
      </div>
    </div>
  );
};

export default ChapterSkeleton;

