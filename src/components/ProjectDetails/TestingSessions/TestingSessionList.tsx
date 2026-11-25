
import React from 'react';
import { TestingSession } from './types/testingSessions';
import SessionCard from './SessionCard';
import { Skeleton } from '@/components/ui/skeleton';

interface TestingSessionListProps {
  sessions: TestingSession[];
  isLoading: boolean;
}

const TestingSessionList: React.FC<TestingSessionListProps> = ({ 
  sessions,
  isLoading 
}) => {
  console.log('TestingSessionList - Sessions:', sessions.length);

  // Sort sessions with active ones first, then by date (most recent first)
  const sortedSessions = [...sessions].sort((a, b) => {
    // Active sessions first
    if ((a.status === 'active' || a.isActive) && !(b.status === 'active' || b.isActive)) {
      return -1;
    }
    if (!(a.status === 'active' || a.isActive) && (b.status === 'active' || b.isActive)) {
      return 1;
    }
    // Then sort by date (most recent first)
    return new Date(b.startDate || b.date).getTime() - 
           new Date(a.startDate || a.date).getTime();
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (sortedSessions.length === 0) {
    return (
      <div className="p-6 bg-gray-50 border border-gray-200 rounded-lg text-center">
        <p className="text-neutral-600">No testing sessions available</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {sortedSessions.map((session) => (
        <SessionCard
          key={session.id}
          session={session}
          isOngoing={session.status === 'active' || session.isActive}
        />
      ))}
    </div>
  );
};

export default TestingSessionList;
