
// @ts-nocheck

import React from "react";
import { Link } from "react-router-dom";
import { Chapter, ChapterStats } from "@/lib/types";
import { Users, TestTube2, UserRound, Clock, Briefcase, ArrowRight } from "lucide-react";
import { formatCSATAsPercentage } from "@/utils/csatCalculations";
import TooltipHelper from "./TooltipHelper";

interface ChapterCardProps {
  chapter: Chapter & {
    chapterName?: string;
    teamMembersList?: string[];
  };
  stats: ChapterStats;
  teamMembers: number;
  daysSinceLastTest: number | null;
  isPortfolio?: boolean;
}

const ChapterCard: React.FC<ChapterCardProps> = ({
  chapter,
  stats,
  teamMembers,
  daysSinceLastTest,
  isPortfolio = false
}) => {
  // Format last tested text
  const getLastTestedText = () => {
    if (daysSinceLastTest === null) return "Never";
    if (daysSinceLastTest === 0) return "Today";
    if (daysSinceLastTest === 1) return "1 day ago";
    if (daysSinceLastTest <= 7) return `${daysSinceLastTest} days ago`;
    if (daysSinceLastTest < 30) {
      const weeks = Math.floor(daysSinceLastTest / 7);
      return weeks === 1 ? "1 week ago" : `${weeks} weeks ago`;
    }
    if (daysSinceLastTest < 365) {
      const months = Math.floor(daysSinceLastTest / 30);
      return months === 1 ? "1 month ago" : `${months} months ago`;
    }
    // Calculate actual years difference more precisely
    const years = Math.floor(daysSinceLastTest / 365.25); // Account for leap years
    return years === 1 ? "1 year ago" : `${years} years ago`;
  };

  // Get color for SUS based on score
  const getSusColor = (score: number) => {
    if (isNaN(score) || score === 0) return "#9CA3AF"; // Gray for no data
    if (score >= 80.3) return "#4284FF"; // Blue (A/A+)
    if (score >= 68) return "#00E29C"; // Green (B)
    if (score >= 51) return "#FF9B4E"; // Amber (C-D)
    return "#F35962"; // Red (F)
  };

  // Get color for CSAT based on percentage
  const getCsatColor = (percentage: number) => {
    if (isNaN(percentage)) return "#9CA3AF"; // Gray for no data
    if (percentage >= 85) return "#4284FF"; // Blue (A/A+)
    if (percentage >= 75) return "#00E29C"; // Green (B)
    if (percentage >= 65) return "#FF9B4E"; // Amber (C-D)
    return "#F35962"; // Red (F)
  };

  const prototypeCSAT = stats.prototypeCSAT;
  const systemCSAT = stats.systemCSAT;
  const prototypeCSATScore = stats.prototypeCSATScore || 0;
  const systemCSATScore = stats.systemCSATScore || 0;
  const prototypeSUS = isNaN(stats.prototypeSUS) ? 0 : Math.round(stats.prototypeSUS);
  const systemSUS = isNaN(stats.systemSUS) ? 0 : Math.round(stats.systemSUS);
  const linkDestination = isPortfolio ? `/portfolio/${chapter.id}` : `/chapter/${chapter.id}`;

  // Create team members tooltip content
  const teamMembersTooltip = chapter.teamMembersList && chapter.teamMembersList.length > 0 ? (
    <div className="max-w-xs">
      <p className="font-medium mb-2">Team Members ({teamMembers}):</p>
      <ul className="space-y-1">
        {chapter.teamMembersList.map((member, index) => (
          <li key={index} className="text-sm">• {member}</li>
        ))}
      </ul>
    </div>
  ) : (
    `${teamMembers} team members`
  );

  return (
    <div className="bg-gray-50 rounded-lg p-6 hover:shadow-md transition-shadow relative group">
      <div className="space-y-5">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <h3 className="text-xl font-semibold text-neutral-900 mb-1 text-left w-max">{chapter.name}</h3>
            {isPortfolio && chapter.chapterName && (
              <p className="text-sm mb-2 text-left text-gray-950">{chapter.chapterName}</p>
            )}
            <TooltipHelper content={teamMembersTooltip}>
              <div className="flex items-center text-neutral-500 text-sm cursor-help">
                <Users className="h-4 w-4 mr-1.5" />
                <span>{teamMembers} team members</span>
              </div>
            </TooltipHelper>
          </div>
          
          {/* Arrow Icon - Only clickable element */}
          <Link to={linkDestination} className="flex-shrink-0 ml-4">
            <div className="p-2 rounded-full hover:bg-gray-100 transition-colors">
              <ArrowRight className="h-5 w-5 text-gray-400 group-hover:text-gray-600 transition-colors" />
            </div>
          </Link>
        </div>
        
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center text-neutral-600">
              <Briefcase className="h-4 w-4 mr-1.5" />
              <span className="text-sm">Projects</span>
            </div>
            <span className="font-medium text-sm">{(stats as any).projectCount ?? chapter.projects?.length ?? 0}</span>
          </div>
          
          <div className="flex items-center justify-between">
            <div className="flex items-center text-neutral-600">
              <TestTube2 className="h-4 w-4 mr-1.5" />
              <span className="text-sm">Test sessions</span>
            </div>
            <span className="font-medium text-sm">{stats.testCount}</span>
          </div>
          
          <div className="flex items-center justify-between">
            <div className="flex items-center text-neutral-600">
              <UserRound className="h-4 w-4 mr-1.5" />
              <span className="text-sm">Users engaged</span>
            </div>
            <span className="font-medium text-sm">{stats.userCount}</span>
          </div>
          
          <div className="flex items-center justify-between">
            <div className="flex items-center text-neutral-600">
              <Clock className="h-4 w-4 mr-1.5" />
              <span className="text-sm">Last tested</span>
            </div>
            <span className="font-medium text-sm">{getLastTestedText()}</span>
          </div>
        </div>
        
        <div className="grid grid-cols-2 gap-0 pt-2 border-t border-gray-100">
          <div className="space-y-4 pr-4 border-r border-gray-200">
            <h4 className="text-neutral-700 mb-1 font-medium text-left text-sm">Prototype Testing</h4>
            
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-neutral-600 text-xs">Projected SUS</span>
                <span 
                  style={{ color: getSusColor(prototypeSUS) }} 
                  className="text-sm font-bold"
                >
                  {prototypeSUS > 0 ? prototypeSUS : '-'}
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div 
                  className="h-2 rounded-full" 
                  style={{
                    width: `${prototypeSUS > 0 ? Math.min(100, prototypeSUS / 100 * 100) : 0}%`,
                    backgroundColor: getSusColor(prototypeSUS)
                  }}
                ></div>
              </div>
            </div>
            
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-neutral-600 text-xs font-normal">CSAT</span>
                <span 
                  style={{ color: getCsatColor(prototypeCSATScore) }} 
                  className="text-sm font-bold"
                >
                  {prototypeCSATScore > 0 ? `${prototypeCSATScore.toFixed(1)}%` : '-'}
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div 
                  className="h-2 rounded-full" 
                  style={{
                    width: `${prototypeCSATScore > 0 ? Math.min(100, prototypeCSATScore) : 0}%`,
                    backgroundColor: getCsatColor(prototypeCSATScore)
                  }}
                ></div>
              </div>
            </div>

          </div>
          
          <div className="space-y-4 pl-4">
            <h4 className="font-medium text-sm text-neutral-700 mb-1 text-left">System Testing</h4>
            
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-neutral-600 text-xs">SUS</span>
                <span 
                  style={{ color: getSusColor(systemSUS) }} 
                  className="text-sm font-bold"
                >
                  {systemSUS > 0 ? systemSUS : '-'}
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div 
                  className="h-2 rounded-full" 
                  style={{
                    width: `${systemSUS > 0 ? Math.min(100, systemSUS / 100 * 100) : 0}%`,
                    backgroundColor: getSusColor(systemSUS)
                  }}
                ></div>
              </div>
            </div>
            
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-neutral-600 text-xs font-normal">CSAT</span>
                <span 
                  style={{ color: getCsatColor(systemCSATScore) }} 
                  className="text-sm font-bold"
                >
                  {systemCSATScore > 0 ? `${systemCSATScore.toFixed(1)}%` : '-'}
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div 
                  className="h-2 rounded-full" 
                  style={{
                    width: `${systemCSATScore > 0 ? Math.min(100, systemCSATScore) : 0}%`,
                    backgroundColor: getCsatColor(systemCSATScore)
                  }}
                ></div>
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};

export default ChapterCard;
