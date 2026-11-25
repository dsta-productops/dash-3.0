
// @ts-nocheck
import React from "react";
import ChapterCard from "../ui/ChapterCard";
import { usePortfoliosList } from "./hooks/usePortfoliosList";
import { usePortfolioStats } from "./hooks/usePortfolioStats";
import ChapterSkeleton from "./components/ChapterSkeleton";
import { ChevronDown } from "lucide-react";

const BATCH_SIZE = 3;

interface ChapterSectionProps {
  selectedChapterId?: string;
  selectedYearId?: string;
  selectedQuarterId?: string | null;
}

const ChapterSection: React.FC<ChapterSectionProps> = ({
  selectedChapterId = 'all',
  selectedYearId,
  selectedQuarterId
}) => {
  const { portfolios, isLoading: metaLoading, error } = usePortfoliosList();
  const [visibleCount, setVisibleCount] = React.useState(BATCH_SIZE);

  // Filter by chapter
  const filtered = React.useMemo(() => {
    if (selectedChapterId === 'all') return portfolios;
    return portfolios.filter(p => p.chapterId === selectedChapterId);
  }, [portfolios, selectedChapterId]);

  // Reset visible count when filter changes
  React.useEffect(() => {
    setVisibleCount(BATCH_SIZE);
  }, [selectedChapterId]);

  // Only request stats for visible portfolio IDs
  const visibleIds = React.useMemo(
    () => filtered.slice(0, visibleCount).map(p => p.id),
    [filtered, visibleCount]
  );

  const { statsMap, isLoading: statsLoading } = usePortfolioStats(
    visibleIds,
    selectedYearId,
    selectedQuarterId
  );

  if (metaLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[...Array(BATCH_SIZE)].map((_, i) => <ChapterSkeleton key={i} />)}
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center text-gray-500 py-8">
        <p>Error loading portfolios: {error.message}</p>
      </div>
    );
  }

  if (filtered.length === 0) {
    return (
      <div className="text-center text-gray-500 py-8">
        <p>{selectedChapterId === 'all' ? 'No portfolios found' : 'No portfolios found for the selected chapter'}</p>
      </div>
    );
  }

  const visiblePortfolios = filtered.slice(0, visibleCount);
  const hasMore = visibleCount < filtered.length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {visiblePortfolios.map((portfolio) => {
          const loaded = statsMap[portfolio.id];
          if (!loaded) {
            return <ChapterSkeleton key={portfolio.id} />;
          }
          return (
            <ChapterCard
              key={portfolio.id}
              chapter={{
                id: portfolio.id,
                name: portfolio.name,
                chapterId: portfolio.chapterId,
                chapterName: portfolio.chapterName,
              }}
              stats={loaded.stats}
              teamMembers={loaded.teamMembers}
              daysSinceLastTest={loaded.daysSinceLastTest}
              isPortfolio={true}
              className="bg-gray-50"
            />
          );
        })}
      </div>

      {hasMore && (
        <div className="flex justify-center pt-2">
          <button
            onClick={() => setVisibleCount(prev => prev + BATCH_SIZE)}
            disabled={statsLoading}
            className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
          >
            {statsLoading ? 'Loading...' : 'View More'}
            {!statsLoading && <ChevronDown className="h-4 w-4" />}
          </button>
        </div>
      )}
    </div>
  );
};

export default ChapterSection;
