
export interface TestingSession {
  id: string;
  date: string;
  endDate?: string;
  startDate?: string;
  name?: string;
  type: string;
  testing_type: 'prototype' | 'system' | 'baseline';
  testUsers: number;
  participantCount?: number;
  metrics: {
    sus: number;
    csat: number;
    csatIndex: number;
    csatPercent?: number; // CSAT percentage (users scoring 5-6 out of 6)
    easeOfUse: number;
    userNeeds: number;
    lookAndFeel: number;
    performance: number;
    nps?: number; // Net Promoter Score
  };
  isActive?: boolean;
  responses?: number;
  additionalInfo?: string | null;
  remarks?: string | null;
  status?: string;
  lastResponseDate?: string;
  additionalQuestions?: Array<{
    question: string;
    type: string;
    average?: number;
  }>;
}
