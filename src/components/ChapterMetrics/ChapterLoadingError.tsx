import React from "react";
import { Button } from "@/components/ui/button";
interface ChapterLoadingProps {
  isLoading: boolean;
}
interface ChapterErrorProps {
  goBack: () => void;
}
export const ChapterLoading: React.FC<ChapterLoadingProps> = ({
  isLoading
}) => {
  if (!isLoading) return null;
  return <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="animate-pulse">
        <div className="h-8 bg-gray-200 rounded mb-4 w-1/4"></div>
        <div className="h-4 bg-gray-200 rounded mb-8 w-1/3"></div>
        <div className="grid grid-cols-5 gap-4 mb-8">
          {[...Array(5)].map((_, i) => <div key={i} className="h-32 bg-gray-200 rounded"></div>)}
        </div>
        <div className="h-12 bg-gray-200 rounded mb-6"></div>
        <div className="grid grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => <div key={i} className="h-64 bg-gray-200 rounded"></div>)}
        </div>
      </div>
    </div>;
};
export const ChapterError: React.FC<ChapterErrorProps> = ({
  goBack
}) => {
  return <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
      <h1 className="text-3xl font-bold text-neutral-900 mb-4">Portfolio Not Found</h1>
      <p className="text-neutral-600 mb-8">The portfolio you're looking for doesn't exist.</p>
      <Button variant="default" onClick={goBack}>
        Go Back
      </Button>
    </div>;
};