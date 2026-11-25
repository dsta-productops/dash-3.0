// @ts-nocheck
import React, { useState, useEffect } from "react";
import { Project, CustomMetric } from "@/lib/types";
import { Settings, MoreVertical, Edit, Trash2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import TooltipHelper from "@/components/ui/TooltipHelper";
import CustomMetricModal from "../CustomMetricModal";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Info } from "lucide-react";
interface UsabilityCardProps {
  project: Project;
  projectMetrics: any;
  testingType: 'all' | 'prototype' | 'system';
  customMetrics: CustomMetric[];
  onAddCustomMetric?: (category: string, value: string, testingType: 'prototype' | 'system' | 'all') => void;
  onUpdateCustomMetric?: (id: string, category: string, value: string, testingType: 'prototype' | 'system' | 'all') => void;
  onDeleteCustomMetric?: (id: string) => void;
}
const UsabilityCard: React.FC<UsabilityCardProps> = ({
  project,
  projectMetrics,
  testingType,
  customMetrics,
  onAddCustomMetric,
  onUpdateCustomMetric,
  onDeleteCustomMetric
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editMetric, setEditMetric] = useState<any | null>(null);

  // Format number to display with one decimal place if needed
  const formatScore = (score: number): string => {
    if (!score && score !== 0) return '0.0';
    return score.toFixed(1);
  };

  // Filter custom metrics based on the current testing type
  const filteredMetrics = customMetrics.filter(metric => 
    metric.testing_type === testingType || metric.testing_type === 'all' || !metric.testing_type ||
    (project.project_type === 'non-digital' && metric.testing_type === 'non-digital')
  );
  const handleSubmit = (category: string, value: string, metricTestingType: 'prototype' | 'system' | 'all') => {
    if (editMetric) {
      onUpdateCustomMetric?.(editMetric.id!, category, value, metricTestingType);
    } else {
      onAddCustomMetric?.(category, value, metricTestingType);
    }
    setModalOpen(false);
    setEditMetric(null);
  };
  const handleOpenAddModal = () => {
    setEditMetric(null);
    setModalOpen(true);
  };
  const handleEdit = (metric: any) => {
    setEditMetric(metric);
    setModalOpen(true);
  };
  const handleDelete = (id: string) => {
    onDeleteCustomMetric?.(id);
  };

  // Debug log to see the metrics being passed
  useEffect(() => {
    console.log(`UsabilityCard - ${testingType} testing metrics:`, {
      SUS: projectMetrics.latestSUS,
      easeOfUse: projectMetrics.latestEaseOfUse,
      userNeeds: projectMetrics.latestUserNeeds,
      testingType: testingType,
      customMetrics: customMetrics
    });
  }, [projectMetrics, testingType, customMetrics]);
  return <div className="bg-gray-50 p-6 rounded-lg relative h-96 flex flex-col">
      {onAddCustomMetric && <Button onClick={handleOpenAddModal} variant="ghost" size="icon" scrollToTop={false} className="absolute top-4 right-4 h-8 w-8 p-1.5 rounded-full bg-transparent hover:bg-gray-100 z-10">
          <Plus className="h-5 w-5 text-neutral-500 hover:text-neutral-900" />
        </Button>}
      
      <div className="flex items-start mb-4">
        <div className="flex-shrink-0 p-2 bg-blue-50 rounded">
          <Settings className="h-5 w-5 text-blue-600" />
        </div>
        <div className="ml-4">
          <h3 className="text-lg font-medium text-neutral-900 text-left">Usability</h3>
        </div>
      </div>

      <ScrollArea className={`flex-1 pr-4 ${project.project_type !== 'non-digital' ? 'border-t border-border pt-3' : ''}`}>
        <div className="space-y-3">
          {/* SUS Score - hidden for both prototype and system tabs, and for non-digital projects */}

          {/* System-specific metrics - only show for system testing */}
          {testingType === 'system' && <div className="pb-2">
              <div className="flex items-center gap-1">
                <p className="text-neutral-600 text-sm text-left">System Performance</p>
                <TooltipHelper 
                  content={<div>How would you rate the performance of the system?<br /><span className="italic">Users responded: {projectMetrics.totalUsers || 0}</span></div>}
                />
              </div>
              <div className="flex items-baseline">
                <span className="font-bold text-neutral-900 text-xl">
                  {formatScore(projectMetrics.latestPerformance)}
                </span>
                <span className="ml-2 text-sm text-neutral-500">/ 6</span>
              </div>
            </div>}

          {/* Prototype-specific metrics - only show for prototype testing and exclude ease of use for non-digital projects */}
          {testingType === 'prototype' && project.project_type !== 'non-digital' && (
            <div className="pb-2">
              <div className="flex items-center gap-1">
                <p className="text-neutral-600 text-sm text-left">Ease of Use</p>
                <TooltipHelper 
                  content={<div>How easy is the system to use?<br /><span className="italic">Users responded: {projectMetrics.totalUsers || 0}</span></div>}
                />
              </div>
              <div className="flex items-baseline">
                <span className="font-bold text-neutral-900 text-xl">
                  {formatScore(projectMetrics.latestEaseOfUse)}
                </span>
                <span className="text-sm text-neutral-500 leading-none ml-1">/ 6</span>
              </div>
            </div>
          )}
            
          {/* Navigation score for prototype testing */}
          {projectMetrics.latestNavigation !== undefined && projectMetrics.latestNavigation !== 0 && (
            <div className="pt-2 pb-2 border-t">
              <div className="flex items-center gap-1">
                <p className="text-neutral-600 text-sm text-left">Ease of Navigation</p>
                <TooltipHelper 
                  content={<div>How easy is it to navigate through the system?<br /><span className="italic">Users responded: {projectMetrics.totalUsers || 0}</span></div>}
                />
              </div>
              <div className="flex items-baseline">
                <span className="font-bold text-neutral-900 text-xl">
                  {formatScore(projectMetrics.latestNavigation)}
                </span>
                <span className="ml-2 text-sm text-neutral-500">/ 6</span>
              </div>
            </div>
          )}
          
          {/* Custom Metrics */}
          {filteredMetrics && filteredMetrics.map(metric => <div key={metric.id} className="pt-2 pb-2 border-t">
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-1">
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
                </div>
                {(onUpdateCustomMetric || onDeleteCustomMetric) && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-6 w-6 p-0">
                        <MoreVertical className="h-4 w-4 text-gray-400" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {onUpdateCustomMetric && (
                        <DropdownMenuItem onClick={() => handleEdit(metric)}>
                          <Edit className="h-4 w-4 mr-2" />
                          Edit
                        </DropdownMenuItem>
                      )}
                      {onDeleteCustomMetric && (
                        <DropdownMenuItem 
                          onClick={() => handleDelete(metric.id!)} 
                          className="text-red-600 focus:text-red-600"
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
              <div className="flex items-baseline">
                <span className="font-bold text-neutral-900 text-xl">
                  {metric.value.toString().includes('/') ? metric.value.toString().split('/')[0] : metric.value.toString()}
                </span>
                <span className="text-sm text-neutral-500">
                  / {metric.value.toString().includes('/') ? metric.value.toString().split('/')[1] : '6'}
                </span>
              </div>
            </div>)}
        </div>
      </ScrollArea>
      
      {/* Modal for adding/editing custom metrics */}
      <CustomMetricModal open={modalOpen} onClose={() => setModalOpen(false)} onSubmit={handleSubmit} initialCategory={editMetric?.category} initialValue={editMetric?.value?.toString().includes('/') ? editMetric.value.toString().split('/')[0] : editMetric?.value?.toString() || ''} currentTestingType={testingType as 'prototype' | 'system' | 'all'} />
    </div>;
};
export default UsabilityCard;