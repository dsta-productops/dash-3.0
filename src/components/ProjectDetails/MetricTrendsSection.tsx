// @ts-nocheck
import React, { useState, useEffect } from "react";
import { Project } from "@/lib/types";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { ChartData } from "@/components/ui/chart-types";

interface MetricTrendsSectionProps {
  project: Project;
}

interface TrendData {
  sus: ChartData[];
  csat: ChartData[];
  easeOfUse: ChartData[];
  lookAndFeel: ChartData[];
  userNeeds: ChartData[];
  systemPerformance: ChartData[];
}

const MetricTrendsSection: React.FC<MetricTrendsSectionProps> = ({ project }) => {
  const [chartData, setChartData] = useState<TrendData>({
    sus: [],
    csat: [],
    easeOfUse: [],
    lookAndFeel: [],
    userNeeds: [],
    systemPerformance: []
  });
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  const csatToPercentage = (score: number): number => {
    return Math.round(score * 100);
  };

  useEffect(() => {
    const fetchChartData = async () => {
      setIsLoading(true);
      try {
        const { data: surveys, error: surveyError } = await supabase
          .from('surveys')
          .select('*')
          .eq('project_id', project.id)
          .order('end_date', { ascending: true });
          
        if (surveyError) throw surveyError;
        
        if (!surveys || surveys.length === 0) {
          setIsLoading(false);
          return;
        }

        const trends: TrendData = {
          sus: [],
          csat: [],
          easeOfUse: [],
          lookAndFeel: [],
          userNeeds: [],
          systemPerformance: []
        };
        
        for (const survey of surveys) {
          const { data: responses, error: responseError } = await supabase
            .from('survey_responses')
            .select('*')
            .eq('survey_id', survey.id);
            
          if (responseError) throw responseError;
          
          if (responses && responses.length > 0) {
            const metrics = calculateMetricsFromResponses(responses, survey.testing_type);
            const surveyDate = survey.end_date;
            const displayDate = new Date(surveyDate).toLocaleDateString("en-US", { 
              month: "short", 
              day: "numeric",
              year: "numeric"
            });
            
            if (metrics.sus) {
              trends.sus.push({
                name: surveyDate,
                value: metrics.sus,
                date: surveyDate,
                testUsers: responses.length,
                displayName: displayDate,
                dataKey: 'SUS'
              });
            }
            
            if (metrics.csat) {
              trends.csat.push({
                name: surveyDate,
                value: csatToPercentage(metrics.csat),
                date: surveyDate,
                testUsers: responses.length,
                displayName: displayDate,
                dataKey: 'CSAT Index'
              });
            }
            
            if (metrics.easeOfUse) {
              trends.easeOfUse.push({
                name: surveyDate,
                value: metrics.easeOfUse,
                date: surveyDate,
                testUsers: responses.length,
                displayName: displayDate,
                dataKey: 'Ease of Use'
              });
            }
            
            if (metrics.lookAndFeel) {
              trends.lookAndFeel.push({
                name: surveyDate,
                value: metrics.lookAndFeel,
                date: surveyDate,
                testUsers: responses.length,
                displayName: displayDate,
                dataKey: 'Look and Feel'
              });
            }
            
            if (metrics.userNeeds) {
              trends.userNeeds.push({
                name: surveyDate,
                value: metrics.userNeeds,
                date: surveyDate,
                testUsers: responses.length,
                displayName: displayDate,
                dataKey: 'User Needs'
              });
            }
            
            if (metrics.performance) {
              trends.systemPerformance.push({
                name: surveyDate,
                value: metrics.performance,
                date: surveyDate,
                testUsers: responses.length,
                displayName: displayDate,
                dataKey: 'System Performance'
              });
            }
          }
        }
        
        setChartData(trends);
      } catch (error) {
        console.error("Error fetching chart data:", error);
        toast({
          title: "Error",
          description: "Failed to load chart data",
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchChartData();
  }, [project.id, toast]);

  const calculateMetricsFromResponses = (responses: any[], testingType: string) => {
    const metrics = {
      sus: 0,
      csat: 0,
      easeOfUse: 0,
      userNeeds: 0,
      lookAndFeel: 0,
      performance: 0
    };
    
    if (responses.length === 0) return metrics;
    
    if (testingType === 'system') {
      let totalSUS = 0;
      let validResponses = 0;
      
      responses.forEach(response => {
        const r = response.responses;
        
        if (r.q1 && r.q2 && r.q3 && r.q4 && r.q5 && 
            r.q6 && r.q7 && r.q8 && r.q9 && r.q10) {
          
          validResponses++;
          
          const oddSum = 
            parseInt(r.q1) + parseInt(r.q3) + parseInt(r.q5) + 
            parseInt(r.q7) + parseInt(r.q9) - 5;
            
          const evenSum = 
            25 - (parseInt(r.q2) + parseInt(r.q4) + parseInt(r.q6) + 
            parseInt(r.q8) + parseInt(r.q10));
            
          const susScore = (oddSum + evenSum) * 2.5;
          
          totalSUS += susScore;
        }
      });
      
      metrics.sus = validResponses > 0 ? totalSUS / validResponses : 0;
    } else {
      let easeOfUseSum = 0;
      let userNeedsSum = 0;
      let validResponses = 0;
      
      responses.forEach(response => {
        const r = response.responses;
        
        if (r.easeOfUse && r.needs) {
          easeOfUseSum += parseInt(r.easeOfUse);
          userNeedsSum += parseInt(r.needs);
          validResponses++;
        }
      });
      
      if (validResponses > 0) {
        metrics.easeOfUse = easeOfUseSum / validResponses;
        metrics.userNeeds = userNeedsSum / validResponses;
        const averageRating = (metrics.easeOfUse + metrics.userNeeds) / 2;
        metrics.sus = (averageRating - 1) * 20;
      }
    }
    
    let highRatings = 0;
    let totalRatings = 0;
    let lookAndFeelSum = 0;
    let performanceSum = 0;
    let performanceCount = 0;
    
    responses.forEach(response => {
      const r = response.responses;
      
      if (r.lookAndFeel) {
        totalRatings++;
        if (parseInt(r.lookAndFeel) >= 5) highRatings++;
        
        lookAndFeelSum += parseInt(r.lookAndFeel);
      }
      
      if (testingType !== 'system' && r.easeOfUse && !metrics.easeOfUse) {
        metrics.easeOfUse += parseInt(r.easeOfUse);
      }
      
      if (r.performance) {
        performanceSum += parseInt(r.performance);
        performanceCount++;
      }
    });
    
    if (totalRatings > 0) {
      if (lookAndFeelSum) {
        metrics.lookAndFeel = lookAndFeelSum / totalRatings;
      }
      metrics.csat = highRatings / totalRatings;
    }
    
    if (performanceCount > 0) {
      metrics.performance = performanceSum / performanceCount;
    }
    
    return metrics;
  };

  const hasChartData = chartData.sus.length > 0 || 
                       chartData.csat.length > 0 ||
                       chartData.easeOfUse.length > 0 || 
                       chartData.lookAndFeel.length > 0;

  if (isLoading) {
    return (
      <div className="space-y-8">
        <h2 className="text-xl font-semibold text-neutral-900 mb-4 text-left">Metric Trends</h2>
        <div className="bg-white border border-gray-200 rounded-lg p-6 h-64 flex items-center justify-center">
          <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-[#1b65f8]"></div>
        </div>
      </div>
    );
  }

  if (!hasChartData) {
    return null;
  }

  const combinedPerformanceData = [];
  const dateSet = new Set([
    ...chartData.sus.map(item => item.name),
    ...chartData.csat.map(item => item.name)
  ]);
  
  const sortedDates = Array.from(dateSet).sort();
  sortedDates.forEach(date => {
    const dataPoint: any = { name: date };
    
    const susItem = chartData.sus.find(item => item.name === date);
    const csatItem = chartData.csat.find(item => item.name === date);
    
    if (susItem) {
      dataPoint.SUS = susItem.value;
      dataPoint.displayName = susItem.displayName;
      dataPoint.testUsers = susItem.testUsers;
    }
    
    if (csatItem) {
      dataPoint["CSAT Index"] = csatItem.value;
      if (!dataPoint.displayName) {
        dataPoint.displayName = csatItem.displayName;
      }
      if (!dataPoint.testUsers) {
        dataPoint.testUsers = csatItem.testUsers;
      }
    }
    
    combinedPerformanceData.push(dataPoint);
  });
  
  const combinedExperienceData = [];
  const experienceDateSet = new Set([
    ...chartData.easeOfUse.map(item => item.name),
    ...chartData.lookAndFeel.map(item => item.name),
    ...chartData.systemPerformance.map(item => item.name)
  ]);
  
  const sortedExperienceDates = Array.from(experienceDateSet).sort();
  sortedExperienceDates.forEach(date => {
    const dataPoint: any = { name: date };
    
    const easeItem = chartData.easeOfUse.find(item => item.name === date);
    const lookItem = chartData.lookAndFeel.find(item => item.name === date);
    const perfItem = chartData.systemPerformance.find(item => item.name === date);
    
    if (easeItem) {
      dataPoint["Ease of Use"] = easeItem.value;
      dataPoint.displayName = easeItem.displayName;
      dataPoint.testUsers = easeItem.testUsers;
    }
    
    if (lookItem) {
      dataPoint["Look and Feel"] = lookItem.value;
      if (!dataPoint.displayName) {
        dataPoint.displayName = lookItem.displayName;
      }
      if (!dataPoint.testUsers) {
        dataPoint.testUsers = lookItem.testUsers;
      }
    }
    
    if (perfItem) {
      dataPoint["System Performance"] = perfItem.value;
      if (!dataPoint.displayName) {
        dataPoint.displayName = perfItem.displayName;
      }
      if (!dataPoint.testUsers) {
        dataPoint.testUsers = perfItem.testUsers;
      }
    }
    
    combinedExperienceData.push(dataPoint);
  });

  return (
    <div className="space-y-8">
      <h2 className="text-xl font-semibold text-neutral-900 mb-4 text-left">Metric Trends</h2>
      
      <div className="grid grid-cols-1 gap-8">
        {combinedPerformanceData.length > 0 && (
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-medium text-neutral-900 mb-4">Key Performance Indicators</h3>
            <div className="h-96">
              <ResponsiveContainer width="100%" height="100%">
                <RechartsLineChart data={combinedPerformanceData} margin={{ top: 20, right: 30, left: 20, bottom: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="displayName" stroke="#737373" fontSize={12} tickMargin={10} />
                  <YAxis 
                    stroke="#737373" 
                    fontSize={12} 
                    width={50}
                    domain={[0, 100]} 
                  />
                  <Tooltip 
                    formatter={(value: number, name: string) => {
                      return [value, name];
                    }}
                  />
                  <Legend />
                  <Line 
                    type="monotone" 
                    dataKey="SUS" 
                    stroke={METRIC_COLORS.SUS}
                    activeDot={{ r: 8 }}
                    strokeWidth={2}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="CSAT Index" 
                    stroke={METRIC_COLORS["CSAT Index"]}
                    activeDot={{ r: 8 }}
                    strokeWidth={2}
                  />
                </RechartsLineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
        
        {combinedExperienceData.length > 0 && (
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-medium text-neutral-900 mb-4">User Experience Metrics</h3>
            <div className="h-96">
              <ResponsiveContainer width="100%" height="100%">
                <RechartsBarChart data={combinedExperienceData} margin={{ top: 20, right: 30, left: 20, bottom: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="displayName" stroke="#737373" fontSize={12} tickMargin={10} />
                  <YAxis 
                    stroke="#737373" 
                    fontSize={12} 
                    width={50} 
                    domain={[0, 6]} 
                  />
                  <Tooltip 
                    formatter={(value: number, name: string) => {
                      return [value.toFixed(1), name];
                    }}
                  />
                  <Legend />
                  <Bar 
                    dataKey="Ease of Use" 
                    fill={METRIC_COLORS["Ease of Use"]}
                    radius={[4, 4, 0, 0]}
                    barSize={30}
                  />
                  <Bar 
                    dataKey="Look and Feel" 
                    fill={METRIC_COLORS["Look and Feel"]}
                    radius={[4, 4, 0, 0]}
                    barSize={30}
                  />
                  <Bar 
                    dataKey="System Performance" 
                    fill={METRIC_COLORS["System Performance"]}
                    radius={[4, 4, 0, 0]}
                    barSize={30}
                  />
                </RechartsBarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

import {
  LineChart as RechartsLineChart,
  Line,
  BarChart as RechartsBarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import { METRIC_COLORS } from "@/components/ui/chart/ChartConstants";

export default MetricTrendsSection;
