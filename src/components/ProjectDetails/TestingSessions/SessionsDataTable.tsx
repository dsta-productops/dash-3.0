
// @ts-nocheck

import React from 'react';
import { formatDistance } from 'date-fns';
import { TestingSession } from './types/testingSessions';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useNavigate } from 'react-router-dom';

interface SessionsDataTableProps {
  sessions: TestingSession[];
  isLoading: boolean;
}

const SessionsDataTable: React.FC<SessionsDataTableProps> = ({
  sessions,
  isLoading
}) => {
  const navigate = useNavigate();
  
  console.log('SessionsDataTable - Sessions received:', sessions.length);
  
  const getLastTestedText = (session: TestingSession) => {
    try {
      // Calculate time ago based on platform-created vs manual upload
      // For platform-created sessions with responses, use latest response date
      // For manual uploads, use survey start date
      const lastTestedDate = session.lastResponseDate ? new Date(session.lastResponseDate) : new Date(session.startDate);
      return `Last tested: ${formatDistance(lastTestedDate, new Date(), {
        addSuffix: true
      })}`;
    } catch (error) {
      return '';
    }
  };
  
  const handleViewResults = (id: string) => {
    navigate(`/surveys`, {
      state: {
        viewResults: true,
        surveyId: id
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
  
  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  
  if (sessions.length === 0) {
    return (
      <div className="p-6 bg-gray-50 border border-gray-200 rounded-lg text-center">
        <p className="text-neutral-600">No testing sessions available</p>
      </div>
    );
  }

  // Sort sessions: active ones first, then by date (most recent first)
  const sortedSessions = [...sessions].sort((a, b) => {
    // First sort by active status
    const aActive = a.status === 'active' || a.isActive;
    const bActive = b.status === 'active' || b.isActive;
    
    if (aActive && !bActive) return -1;
    if (!aActive && bActive) return 1;
    
    // Then sort by date (most recent first)
    return new Date(b.date).getTime() - new Date(a.date).getTime();
  });
  
  console.log(`SessionsDataTable - Rendering ${sortedSessions.length} sessions`);
  
  return (
    <div className="space-y-8">
      {sortedSessions.map(session => {
        console.log(`SessionsDataTable - Rendering session: ${session.id}, type: ${session.testing_type}`);
        const isSystemTest = session.testing_type === 'system';
        const dateRange = `${session.date}${session.endDate ? ` - ${session.endDate}` : ''}`;
        const lastTested = getLastTestedText(session);
        const isActive = session.status === 'active' || session.isActive;
        
        return (
          <div key={session.id} className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="flex justify-between items-start mb-6">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-lg font-semibold">
                    {isSystemTest ? "System Testing" : "Prototype Testing"}
                  </h3>
                  {isActive && (
                    <Badge variant="success" className="bg-green-100 text-green-800 hover:bg-green-200">
                      Active
                    </Badge>
                  )}
                </div>
                <p className="text-gray-600 font-normal text-sm">{dateRange} • {lastTested}</p>
              </div>
              <Button variant="outline" className="whitespace-nowrap" onClick={() => handleViewResults(session.id)}>
                View Test Results
              </Button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
              <div>
                <p className="text-gray-500 text-sm text-left">Test Users</p>
                <p className="font-semibold text-left text-lg">
                  {session.participantCount || session.testUsers || 0}
                </p>
              </div>
              
              <div>
                <p className="text-gray-500 text-sm text-left">
                  {isSystemTest ? "SUS" : "Projected SUS"}
                </p>
                <p className="font-semibold text-left text-lg">
                  {formatSUS(session.metrics?.sus)}
                </p>
              </div>
              
              <div>
                <p className="text-gray-500 text-sm text-left">CSAT Index</p>
                <p className="text-blue-600 text-left font-semibold text-xl">
                  {session.metrics?.csatIndex !== undefined 
                    ? formatCSAT(session.metrics.csatIndex) 
                    : session.metrics?.csat !== undefined 
                      ? formatCSAT(session.metrics.csat * 100) 
                      : "-"
                  }
                </p>
              </div>
              
              {isSystemTest ? (
                <div>
                  <p className="text-gray-500 text-sm text-left">System Performance</p>
                  <p className="font-semibold text-xl text-left">
                    {session.metrics?.performance > 0 ? `${session.metrics.performance.toFixed(1)}/6` : session.metrics?.performance === 0 ? "0/6" : "-"}
                  </p>
                </div>
              ) : (
                <div>
                  <p className="text-gray-500 text-sm text-left">Meet User Needs</p>
                  <p className="font-semibold text-xl text-left">
                    {session.metrics?.userNeeds > 0 ? `${session.metrics.userNeeds.toFixed(1)}/6` : session.metrics?.userNeeds === 0 ? "0/6" : "-"}
                  </p>
                </div>
              )}
            </div>
            
            {session.remarks && (
              <div>
                <p className="text-gray-500 text-sm mb-1">Remarks</p>
                <p className="bg-gray-50 p-3 rounded-md text-neutral-700">
                  {session.remarks}
                </p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default SessionsDataTable;
