// @ts-nocheck
import React from "react";
import { formatDistance } from "date-fns";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { TestingSession } from "./types/testingSessions";
interface SessionProps {
  session: TestingSession;
  projectType?: string;
  onDelete?: (id: string) => void;
  isOngoing?: boolean;
}
const SessionCard: React.FC<SessionProps> = ({
  session,
  projectType,
  onDelete,
  isOngoing = false
}) => {
  const navigate = useNavigate();
  console.log(`Rendering SessionCard for session ${session.id}, type: ${session.testing_type}, active: ${isOngoing}`);

  // Format date range
  let dateRange = session.date;
  if (session.endDate) {
    dateRange = `${session.date} - ${session.endDate}`;
  }

  // Calculate time ago based on platform-created vs manual upload
  // For platform-created sessions with responses, use latest response date
  // For manual uploads, use survey start date
  console.log(`SessionCard ${session.id}: lastResponseDate=${session.lastResponseDate}, using ${session.lastResponseDate ? 'response date' : 'start date'}`);
  const lastTestedDate = session.lastResponseDate ? new Date(session.lastResponseDate) : new Date(session.startDate);
  const timeAgo = formatDistance(lastTestedDate, new Date(), {
    addSuffix: true
  });
  const handleViewResults = () => {
    navigate(`/surveys`, {
      state: {
        viewResults: true,
        surveyId: session.id
      }
    });
  };

  // Helper function to format SUS values
  const formatSUS = (value: number | undefined): string => {
    if (value === undefined || value === null) return "-";
    return value === 0 ? "0" : value.toFixed(1);
  };

  // Helper function to format CSAT values
  const formatCSAT = (value: number | undefined): string => {
    if (value === undefined || value === null) return "-";
    return value === 0 ? "0%" : `${value.toFixed(1)}%`;
  };

  // Helper function to format NPS values
  const formatNPS = (value: number | undefined): string => {
    if (value === undefined || value === null) return "-";
    if (value === 0) return "0";
    return value > 0 ? `+${value.toFixed(1)}` : value.toFixed(1);
  };
  
  const isSystemTest = session.type === 'system' || session.testing_type === 'system';
  const isBaseline = session.type === 'baseline' || session.testing_type === 'baseline';
  const isNonDigital = projectType === 'non-digital';

  // For baseline, detect which question set was used
  const baselineQuestionSet = isBaseline ? (
    session.metrics?.performance > 0 ? 'system' :
    session.metrics?.easeOfUse > 0 ? 'prototype' : 
    (isNonDigital ? 'non-digital' : 'system')
  ) : null;

  return <Card className="w-full bg-white hover:shadow-md transition-shadow bg-gray-50 border-none">
      <CardContent className="p-6 space-y-6 bg-gray-50 border-none ">
        {/* Header Section */}
        <div className="flex justify-between items-start">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <h3 className="font-semibold text-neutral-900 text-lg">
                {isBaseline ? "Baseline Testing" : isNonDigital ? "Non-digital Testing" : (isSystemTest ? "System Testing" : "Prototype Testing")}
              </h3>
              {isBaseline && baselineQuestionSet && baselineQuestionSet !== 'non-digital' && (
                <Badge variant="outline" className="text-xs">
                  {baselineQuestionSet === 'system' ? 'System Questions' : 'Prototype Questions'}
                </Badge>
              )}
              {isBaseline && baselineQuestionSet === 'non-digital' && (
                <Badge variant="outline" className="text-xs">Non-digital Questions</Badge>
              )}
              {isOngoing && <Badge variant="success" className="text-xs bg-[#b3e64d] text-#629300 ">
                  Active
                </Badge>}
            </div>
            <p className="text-neutral-600 text-sm">
              {dateRange} • Last tested: {timeAgo}
            </p>
          </div>
          <Button variant="outline" onClick={handleViewResults} className="whitespace-nowrap">
            View Test Results
          </Button>
        </div>

        {/* Metrics Grid */}
        {(isNonDigital && !isBaseline) || (isBaseline && baselineQuestionSet === 'non-digital') ? (
          /* Non-digital projects - Show test users and CSAT */
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <div>
              <p className="text-sm text-neutral-600 mb-1 text-left">Test Users</p>
              <p className="font-semibold text-left text-xl">
                {session.testUsers || session.participantCount || 0}
              </p>
            </div>
            <div>
              <p className="text-sm text-neutral-600 mb-1 text-left">CSAT</p>
              <p className="font-semibold text-left text-xl">
                {session.metrics?.csatIndex !== undefined && session.metrics?.csatIndex !== null
                  ? formatCSAT(session.metrics.csatIndex)
                  : "-"}
              </p>
            </div>
          </div>
        ) : (isSystemTest || (isBaseline && baselineQuestionSet === 'system')) ? <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-7 gap-4">
            <div>
              <p className="text-sm text-neutral-600 mb-1 text-left">Test Users</p>
              <p className="font-semibold text-left text-xl">
                {session.testUsers || session.participantCount || 0}
              </p>
            </div>
            
            <div>
              <p className="text-sm text-neutral-600 mb-1 text-left">SUS</p>
              <p className="font-semibold text-left text-xl">
                {session.metrics?.sus !== undefined ? formatSUS(session.metrics.sus) : "-"}
              </p>
            </div>

            <div>
              <p className="text-sm text-neutral-600 mb-1 text-left">CSAT</p>
              <p className="font-semibold text-left text-xl">
                {session.metrics?.csatPercent !== undefined ? formatCSAT(session.metrics.csatPercent) : "-"}
              </p>
            </div>
            
            
            <div>
              <p className="text-sm text-neutral-600 mb-1 text-left">Look and Feel</p>
              <p className="font-semibold text-left text-xl">
                {session.metrics?.lookAndFeel > 0 ? `${session.metrics.lookAndFeel.toFixed(1)}/6` : session.metrics?.lookAndFeel === 0 ? "0/6" : "-"}
              </p>
            </div>
            
            <div>
              <p className="text-sm text-neutral-600 mb-1 text-left">System Performance</p>
              <p className="font-semibold text-left text-xl">
                {session.metrics?.performance > 0 ? `${session.metrics.performance.toFixed(1)}/6` : session.metrics?.performance === 0 ? "0/6" : "-"}
              </p>
            </div>
            
            <div>
              <p className="text-sm text-neutral-600 mb-1 text-left">Meet User Needs</p>
              <p className="font-semibold text-left text-xl">
                {session.metrics?.userNeeds > 0 ? `${session.metrics.userNeeds.toFixed(1)}/6` : session.metrics?.userNeeds === 0 ? "0/6" : "-"}
              </p>
            </div>
          </div> : <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <div>
              <p className="text-sm text-neutral-600 mb-1 text-left">Test Users</p>
              <p className="font-semibold text-left text-xl">
                {session.testUsers || session.participantCount || 0}
              </p>
            </div>
            
            <div>
              <p className="text-sm text-neutral-600 mb-1 text-left">Projected SUS</p>
              <p className="font-semibold text-left text-xl">
                {session.metrics?.sus !== undefined ? formatSUS(session.metrics.sus) : "-"}
              </p>
            </div>

            <div>
              <p className="text-sm text-neutral-600 mb-1 text-left">CSAT</p>
              <p className="font-semibold text-left text-xl">
                {session.metrics?.csatPercent !== undefined ? formatCSAT(session.metrics.csatPercent) : "-"}
              </p>
            </div>
            
            <div>
              <p className="text-sm text-neutral-600 mb-1 text-left">Meet User Needs</p>
              <p className="font-semibold text-left text-xl">
                {session.metrics?.userNeeds > 0 ? `${session.metrics.userNeeds.toFixed(1)}/6` : session.metrics?.userNeeds === 0 ? "0/6" : "-"}
              </p>
            </div>
            
            <div>
              <p className="text-sm text-neutral-600 mb-1 text-left">Ease of Use</p>
              <p className="font-semibold text-left text-xl">
                {session.metrics?.easeOfUse > 0 ? `${session.metrics.easeOfUse.toFixed(1)}/6` : session.metrics?.easeOfUse === 0 ? "0/6" : "-"}
              </p>
            </div>
            
            <div>
              <p className="text-sm text-neutral-600 mb-1 text-left">Look and Feel</p>
              <p className="font-semibold text-left text-xl">
                {session.metrics?.lookAndFeel > 0 ? `${session.metrics.lookAndFeel.toFixed(1)}/6` : session.metrics?.lookAndFeel === 0 ? "0/6" : "-"}
              </p>
            </div>
          </div>}
        
        {/* Additional Questions Section */}
        {((session.additionalQuestions && session.additionalQuestions.length > 0) || (!isNonDigital && session.metrics?.nps !== undefined)) && <div>
            <p className="text-sm mb-2 text-left font-medium text-neutral-700">Additional Questions</p>
            {console.log(`SessionCard ${session.id} - Additional questions:`, session.additionalQuestions)}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {session.additionalQuestions
                ?.filter((question: any) => {
                  // Remove NPS questions that have a scale (showing as x/6 format)
                  // Keep only the proper Net Promoter Score that shows as +/- number
                  if ((question.metrics === 'NPS' || 
                       question.id === 'NPS' || 
                       question.text?.toLowerCase().includes('net promoter') ||
                       question.text?.toLowerCase().includes('nps')) && 
                      (question.scale === 6 || question.scale === '6' || 
                       question.type === 'likert_6' ||
                       question.average !== undefined)) {
                    return false;
                  }
                  return true;
                })
                .map((question: any, index: number) => {
                  // Use metrics (metric ID) as the primary label, fall back to question text or ID
                  const questionLabel = question.metrics || question.text || question.id || `Additional ${index + 1}`;
                  
                  const questionScale = question.scale || (question.type === 'likert_10' ? '10' : '6');
                  const questionAverage = question.average !== undefined ? question.average.toFixed(1) : '-';
                  
                  console.log(`SessionCard ${session.id} - Question ${index}:`, {
                    id: question.id,
                    text: question.text,
                    metrics: question.metrics,
                    scale: questionScale,
                    average: questionAverage,
                    originalQuestion: question
                  });
                  
                  return (
                    <div key={question.id || index}>
                       <div className="flex items-center gap-1 mb-1">
                         <p className="text-sm text-neutral-600 text-left">{questionLabel}</p>
                       </div>
                      <p className="font-semibold text-left text-xl">
                        {questionAverage}/{questionScale}
                      </p>
                    </div>
                  );
                })}
              
              {/* NPS - Show under additional questions if available */}
              {!isNonDigital && session.metrics?.nps !== undefined && (
                <div>
                   <div className="flex items-center gap-1 mb-1">
                     <p className="text-sm text-neutral-600 text-left">NPS</p>
                   </div>
                  <p className="font-semibold text-left text-xl">
                    {formatNPS(session.metrics.nps)}
                  </p>
                </div>
              )}
            </div>
          </div>}

        {/* Remarks Section */}
        {session.remarks && <div>
            <p className="text-sm text-neutral-600 mb-1 text-left font-medium">Remarks</p>
            <p className="text-sm text-neutral-700 bg-gray-100 p-3 rounded-md text-left">
              {session.remarks}
            </p>
          </div>}
      </CardContent>
    </Card>;
};
export default SessionCard;