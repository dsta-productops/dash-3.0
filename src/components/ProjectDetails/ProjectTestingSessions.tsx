// @ts-nocheck
import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { fetchProjectTestingSessions } from "./TestingSessions/services/testingSessionsService";
import { TestingSession } from "./TestingSessions/types/testingSessions";
import SessionCard from "./TestingSessions/SessionCard";
import { Skeleton } from "@/components/ui/skeleton";
interface ProjectTestingSessionsProps {
  projectId?: string;
  projectType?: string;
  yearStartDate?: string;
  yearEndDate?: string;
}
const ProjectTestingSessions: React.FC<ProjectTestingSessionsProps> = ({
  projectId: propProjectId,
  projectType,
  yearStartDate,
  yearEndDate
}) => {
  const {
    projectId: paramProjectId
  } = useParams<{
    projectId: string;
  }>();
  const [isLoading, setIsLoading] = useState(true);
  const [sessions, setSessions] = useState<TestingSession[]>([]);
  const projectId = propProjectId || paramProjectId;
  useEffect(() => {
    const loadTestingSessions = async () => {
      if (!projectId) return;
      console.log(`ProjectTestingSessions - Loading sessions for project ${projectId}`);
      if (yearStartDate && yearEndDate) {
        console.log(`ProjectTestingSessions - Date range: ${yearStartDate} to ${yearEndDate}`);
      }
      setIsLoading(true);
      try {
        const {
          pastSessions,
          ongoingSessions
        } = await fetchProjectTestingSessions(projectId, yearStartDate, yearEndDate);

        // Sort sessions with active ones first, then by date (most recent first)
        const allSessions = [...ongoingSessions, ...pastSessions].sort((a, b) => {
          // Active sessions first
          if ((a.status === 'active' || a.isActive) && !(b.status === 'active' || b.isActive)) {
            return -1;
          }
          if (!(a.status === 'active' || a.isActive) && (b.status === 'active' || b.isActive)) {
            return 1;
          }
          // Then sort by date (most recent first)
          return new Date(b.startDate || b.date).getTime() - new Date(a.startDate || a.date).getTime();
        });
        console.log(`ProjectTestingSessions - Loaded ${allSessions.length} total sessions (${pastSessions.length} past, ${ongoingSessions.length} ongoing)`);
        setSessions(allSessions);
      } catch (error) {
        console.error("ProjectTestingSessions - Error loading sessions:", error);
        setSessions([]);
      } finally {
        setIsLoading(false);
      }
    };
    loadTestingSessions();
  }, [projectId, yearStartDate, yearEndDate]);
  if (isLoading) {
    return <div>
        <div className="mb-6">
          <h2 className="text-xl font-semibold text-neutral-900">Testing Sessions</h2>
        </div>
        <div className="space-y-6">
          {[1, 2, 3].map((_, index) => <div key={index} className="animate-pulse">
              <div className="h-48 bg-gray-200 rounded-lg"></div>
            </div>)}
        </div>
      </div>;
  }
  if (sessions.length === 0) {
    return <div>
        <div className="mb-6">
          <h2 className="text-xl font-semibold text-neutral-900">Testing Sessions</h2>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-8 text-center">
          <p className="text-gray-500">No testing sessions found for this project.</p>
        </div>
      </div>;
  }
  return <div>
      <div className="mb-6">
        
      </div>
      
      <div className="space-y-6">
        {sessions.map(session => <SessionCard key={session.id} session={session} projectType={projectType} isOngoing={session.status === 'active' || session.isActive} />)}
      </div>
    </div>;
};
export default ProjectTestingSessions;