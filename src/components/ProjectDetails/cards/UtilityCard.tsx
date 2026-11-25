// @ts-nocheck
import React, { useState, useEffect } from "react";
import { Project, CustomMetric } from "@/lib/types";
import { Target, MoreVertical, Edit, Trash2, Plus, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import TooltipHelper from "@/components/ui/TooltipHelper";
import CustomMetricModal from "../CustomMetricModal";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Info } from "lucide-react";
interface UtilityCardProps {
  project: Project;
  projectMetrics: any;
  customMetrics: CustomMetric[];
  testingType: 'all' | 'prototype' | 'system';
  onAddCustomMetric: (category: string, value: string, testingType: 'prototype' | 'system' | 'all', validated?: boolean, lastValidatedDate?: Date) => void;
  onUpdateCustomMetric: (id: string, category: string, value: string, testingType: 'prototype' | 'system' | 'all', validated?: boolean, lastValidatedDate?: Date) => void;
  onDeleteCustomMetric: (id: string) => void;
}
const UtilityCard: React.FC<UtilityCardProps> = ({
  project,
  projectMetrics,
  customMetrics,
  testingType,
  onAddCustomMetric,
  onUpdateCustomMetric,
  onDeleteCustomMetric
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editMetric, setEditMetric] = useState<CustomMetric | null>(null);
  const [workEfficiencyData, setWorkEfficiencyData] = useState<any[]>([]);

  // Format number to display with one decimal place if needed
  const formatScore = (score: number): string => {
    if (!score && score !== 0) return '0.0';
    return score.toFixed(1);
  };
  const handleSubmit = (category: string, value: string, metricTestingType: 'prototype' | 'system' | 'all', validated?: boolean, lastValidatedDate?: Date) => {
    if (editMetric) {
      // For editing, retain the original testing type unless explicitly changing it
      onUpdateCustomMetric(editMetric.id!, category, value, metricTestingType, validated, lastValidatedDate);
    } else {
      // For new metrics, use the current testing type
      onAddCustomMetric(category, value, metricTestingType, validated, lastValidatedDate);
    }
    setModalOpen(false);
    setEditMetric(null);
  };
  const handleOpenAddModal = () => {
    setEditMetric(null);
    setModalOpen(true);
  };
  const handleEdit = (metric: CustomMetric) => {
    setEditMetric(metric);
    setModalOpen(true);
  };
  const handleDelete = (id: string) => {
    onDeleteCustomMetric(id);
  };

  // Filter custom metrics based on the current testing type
  const filteredMetrics = customMetrics.filter(metric => 
    metric.testing_type === testingType || metric.testing_type === 'all' || !metric.testing_type ||
    (project.project_type === 'non-digital' && metric.testing_type === 'non-digital')
  );

  // Fetch work efficiency data from survey responses
  useEffect(() => {
    const fetchWorkEfficiencyData = async () => {
      try {
        // Query survey responses for work efficiency data
        let query = supabase
          .from('survey_responses')
          .select(`
            id,
            responses,
            created_at,
            survey_id,
            surveys!inner(testing_type, project_id)
          `)
          .eq('surveys.project_id', project.id);

        const { data: responses, error } = await query;

        if (error) {
          console.error('Error fetching work efficiency data:', error);
          return;
        }

        if (!responses || responses.length === 0) {
          console.log('No survey responses found for work efficiency');
          return;
        }

        // Extract work efficiency metrics from responses
        const workEfficiencyMetrics: any[] = [];
        
        responses.forEach((response: any) => {
          if (response.responses && response.responses.work_efficiency) {
            const testingType = response.surveys?.testing_type;
            if (testingType) {
              workEfficiencyMetrics.push({
                id: `work_efficiency_${testingType}_${response.id}`,
                category: 'Work Efficiency',
                value: `${formatScore(response.responses.work_efficiency)}/6`,
                testing_type: testingType,
                created_at: response.created_at
              });
            }
          }
        });

        // Average by testing type if multiple entries exist
        const averaged = workEfficiencyMetrics.reduce((acc: any[], metric: any) => {
          const existing = acc.find(m => m.testing_type === metric.testing_type);
          if (existing) {
            const existingValue = parseFloat(existing.value.split('/')[0]);
            const newValue = parseFloat(metric.value.split('/')[0]);
            const avgValue = (existingValue + newValue) / 2;
            existing.value = `${formatScore(avgValue)}/6`;
          } else {
            acc.push(metric);
          }
          return acc;
        }, []);

        console.log('Work Efficiency data found:', averaged);
        setWorkEfficiencyData(averaged);

      } catch (error) {
        console.error('Error in fetchWorkEfficiencyData:', error);
      }
    };

    if (project?.id) {
      fetchWorkEfficiencyData();
    }
  }, [project.id]);

  // Filter work efficiency data by current testing type
  const filteredWorkEfficiencyData = workEfficiencyData.filter(metric => 
    testingType === 'all' || metric.testing_type === testingType
  );
  
  // Combine filtered custom metrics with work efficiency metrics
  const allMetrics = [...filteredMetrics, ...filteredWorkEfficiencyData];

  // Debug logging
  React.useEffect(() => {
    console.log('UtilityCard - Total custom metrics received:', customMetrics.length);
    console.log('UtilityCard - Custom metrics:', customMetrics);
    console.log('UtilityCard - Filtered metrics for display:', filteredMetrics);
    console.log('UtilityCard - Work Efficiency data:', workEfficiencyData);
    console.log('UtilityCard - Filtered Work Efficiency data:', filteredWorkEfficiencyData);
    console.log('UtilityCard - All metrics for display:', allMetrics);
    console.log('UtilityCard - Current testing type:', testingType);
  }, [customMetrics, filteredMetrics, workEfficiencyData, filteredWorkEfficiencyData, allMetrics, testingType]);
  return <div className="bg-gray-50  p-6 rounded-lg relative h-96 flex flex-col">
      <Button onClick={handleOpenAddModal} variant="ghost" size="icon" className="absolute top-4 right-4 p-0 h-8 w-8 z-10" scrollToTop={false}>
        <Plus className="h-5 w-5 text-neutral-500 hover:text-neutral-900" />
      </Button>
      
      <div className="flex items-start mb-4">
        <div className="flex-shrink-0 p-2 bg-purple-50 rounded">
          <Target className="h-5 w-5 text-purple-600" />
        </div>
        <div className="ml-4 flex-1">
          <h3 className="text-lg font-medium text-neutral-900 text-left">Ops Impact</h3>
        </div>
      </div>

      <ScrollArea className={`flex-1 pr-4 ${project.project_type !== 'non-digital' ? 'border-t border-border pt-3' : ''}`}>
        <div className="space-y-3">
          {/* User Needs - Show for both prototype and system testing, hide for non-digital projects */}
          {(testingType === 'prototype' || testingType === 'system') && project.project_type !== 'non-digital' && (
            <div className="pb-2">
              <div className="flex items-center gap-1">
                <p className="text-neutral-600 text-sm text-left">Meet User Needs</p>
                <TooltipHelper 
                  content={<div>How well does the system meet your needs?<br /><span className="italic">Users responded: {projectMetrics.totalUsers || 0}</span></div>}
                />
              </div>
              <div className="flex items-baseline">
                <span className="font-bold text-neutral-900 text-xl">
                  {formatScore(projectMetrics.latestUserNeeds)}
                </span>
                <span className="ml-2 text-sm text-neutral-500">/ 6</span>
              </div>
            </div>
          )}
          
          {/* All Metrics - combined custom metrics and work efficiency metrics */}
          {allMetrics && allMetrics.map(metric => <div key={metric.id} className={`pt-2 pb-2 border-t ${testingType === 'prototype' || testingType === 'system' ? '' : 'first:border-t-0 first:pt-0'}`}>
               <div className="flex justify-between items-start">
                 <div className="flex-1 mr-4">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="text-neutral-600 text-sm text-left">{metric.category}</p>
                      {metric.questionText && (
                        <TooltipHelper 
                          content={<div className="max-w-xs">
                            <p>{metric.questionText}</p>
                            {metric.userCount && (
                              <p className="italic">Users responded: {metric.userCount}</p>
                            )}
                          </div>}
                        />
                      )}
                      {metric.validated !== undefined && <div className="flex items-center">
                          {metric.validated ? <CheckCircle2 className="h-4 w-4 text-green-500" /> : <CheckCircle2 className="h-4 w-4 text-gray-400" />}
                        </div>}
                    </div>
                   <div className="flex items-baseline">
                     <span className="font-bold text-neutral-900 text-xl">{metric.value.toString().replace(/\/6$/, '')}</span>
                     {(metric.category === 'Meet User Needs' || metric.category === 'Work Efficiency' || metric.questionText) && (
                       <span className="text-sm text-neutral-500">/ 6</span>
                     )}
                   </div>
                  {metric.validated && metric.last_validated_date && <p className="text-xs text-neutral-500 mt-1">
                      Last validated: {format(new Date(metric.last_validated_date), "MMM dd, yyyy")}
                    </p>}
                </div>
                {/* Only show edit/delete options for custom metrics, not work efficiency metrics */}
                {!metric.id?.toString().startsWith('work_efficiency_') && <div className="flex-shrink-0">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0" scrollToTop={false}>
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => handleEdit(metric)}>
                        <Edit className="mr-2 h-4 w-4" />
                        <span className="text-sm">Edit</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleDelete(metric.id!)} className="text-red-600">
                        <Trash2 className="mr-2 h-4 w-4" />
                        <span>Delete</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>}
              </div>
            </div>)}
        </div>
      </ScrollArea>
      
      {/* Modal for adding/editing custom metrics */}
      <CustomMetricModal open={modalOpen} onClose={() => setModalOpen(false)} onSubmit={handleSubmit} initialCategory={editMetric?.category} initialValue={editMetric?.value?.toString().includes('/') ? editMetric.value.toString().split('/')[0] : editMetric?.value?.toString() || ''} initialValidated={editMetric?.validated} initialLastValidatedDate={editMetric?.last_validated_date ? new Date(editMetric.last_validated_date) : undefined} currentTestingType={testingType as 'prototype' | 'system' | 'all'} metricType="ops_impact" />
    </div>;
};
export default UtilityCard;