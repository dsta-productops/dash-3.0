
export interface ChartData {
  name: string;
  value: number;
  [key: string]: any; // Allow any additional properties
  date?: string;
  testUsers?: number;
  dataKey?: string;
  displayName?: string;
}

export interface ChartMetric {
  name: string;
  value: number;
  color?: string;
}

export interface MetricsData {
  date: string;
  displayName: string;
  sus?: number;
  projectedSus?: number;
  csat?: number;
  csatIndex?: number;
  userNeeds?: number;
  easeOfUse?: number;
  testUsers?: number;
}

export interface TestingSession {
  id: string;
  date: string;
  type: 'system' | 'prototype';
  testUsers: number;
  metrics: {
    sus?: number;
    projectedSus?: number;
    csat: number;
    easeOfUse: number;
    userNeeds: number;
  };
  additionalInfo?: string;
}
