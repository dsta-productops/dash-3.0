
import React from "react";
import { Chapter, ChapterStats } from "@/lib/types";
import StatsCard from "@/components/ui/StatsCard";

interface ChapterMetricsHeaderProps {
  chapter: Chapter;
  stats: ChapterStats | null;
  prevStats: ChapterStats | null;
}

const ChapterMetricsHeader: React.FC<ChapterMetricsHeaderProps> = ({
  chapter,
  stats,
  prevStats
}) => {
  // Count active projects
  const activeProjects = chapter.projects.filter(p => !p.isArchived && (!p.project_status || p.project_status === 'active')).length;

  // Convert CSAT score to percentage (system data only)
  let csatPercentage = 0;
  if (stats) {
    // If there are system tests, show the calculated CSAT percentage
    csatPercentage = stats.systemCSAT;
  }

  // Calculate trends based on previous quarter's data
  const calculateTrend = (current: number, previous: number | undefined | null): string => {
    // If no previous data or previous is 0, show current value as positive trend
    if (previous === undefined || previous === null || previous === 0) {
      return current > 0 ? `+${current}` : "0";
    }
    const difference = current - previous;
    return difference >= 0 ? `+${difference}` : `${difference}`;
  };
  
  const calculatePercentTrend = (current: number, previous: number | undefined | null): string => {
    // If no previous data or previous is 0, show current value as positive percentage trend
    if (previous === undefined || previous === null || previous === 0) {
      return current > 0 ? `+${current.toFixed(1)}%` : "0%";
    }
    const difference = current - previous;
    return difference >= 0 ? `+${difference.toFixed(1)}%` : `${difference.toFixed(1)}%`;
  };

  const calculateDecimalTrend = (current: number, previous: number | undefined | null): string => {
    // If no previous data or previous is 0, show current value as positive decimal trend
    if (previous === undefined || previous === null || previous === 0) {
      return current > 0 ? `+${current.toFixed(1)}` : "0.0";
    }
    const difference = current - previous;
    return difference >= 0 ? `+${difference.toFixed(1)}` : `${difference.toFixed(1)}`;
  };

  // Get trend directions
  const getDirection = (current: number, previous: number | undefined | null): "up" | "down" | "neutral" => {
    // If no previous data or previous is 0, and current > 0, show as up trend
    if (previous === undefined || previous === null || previous === 0) {
      return current > 0 ? "up" : "neutral";
    }
    if (current > previous) return "up";
    if (current < previous) return "down";
    return "neutral";
  };

  // Current values - use 0 as fallback if stats is null
  const currentTests = stats?.testCount || 0;
  const currentUsers = stats?.userCount || 0;
  const currentSUS = stats?.systemSUS || 0;
  const currentCSATScore = stats?.systemCSATScore || 0;
  const currentCSAT = csatPercentage;

  // Previous values - handle the case where prevStats might be null or have undefined properties
  const prevTests = prevStats?.testCount;
  const prevUsers = prevStats?.userCount;
  const prevSUS = prevStats?.systemSUS;
  const prevCSATScore = prevStats?.systemCSATScore;
  const prevCSAT = prevStats?.systemCSAT;

  // Calculate trends for each metric
  const testsTrend = calculateTrend(currentTests, prevTests);
  const usersTrend = calculateTrend(currentUsers, prevUsers);
  const susTrend = calculateDecimalTrend(currentSUS, prevSUS);
  const csatScoreTrend = calculatePercentTrend(currentCSATScore, prevCSATScore);
  const csatTrend = calculatePercentTrend(currentCSAT, prevCSAT);

  // Calculate trend directions
  const testsDirection = getDirection(currentTests, prevTests);
  const usersDirection = getDirection(currentUsers, prevUsers);
  const susDirection = getDirection(currentSUS, prevSUS);
  const csatScoreDirection = getDirection(currentCSATScore, prevCSATScore);
  const csatDirection = getDirection(currentCSAT, prevCSAT);
  
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-8">
      <StatsCard 
        title="Active Projects" 
        value={activeProjects.toString()} 
        trend="+0" 
        trendLabel="vs. last quarter" 
        trendDirection="neutral" 
      />
      <StatsCard 
        title="Test Sessions" 
        value={currentTests.toString()} 
        trend={testsTrend} 
        trendLabel="vs. last quarter" 
        trendDirection={testsDirection} 
      />
      <StatsCard 
        title="Users Engaged" 
        value={currentUsers.toString()} 
        trend={usersTrend} 
        trendLabel="vs. last quarter" 
        trendDirection={usersDirection} 
      />
      <StatsCard 
        title="System SUS" 
        value={currentSUS.toFixed(1)} 
        trend={susTrend} 
        trendLabel="vs. last quarter" 
        trendDirection={susDirection} 
      />
      <StatsCard 
        title="CSAT" 
        value={`${currentCSATScore.toFixed(1)}%`} 
        trend={csatScoreTrend} 
        trendLabel="vs. last quarter" 
        trendDirection={csatScoreDirection} 
      />
    </div>
  );
};

export default ChapterMetricsHeader;
