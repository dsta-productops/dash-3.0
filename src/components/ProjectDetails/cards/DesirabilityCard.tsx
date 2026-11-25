// @ts-nocheck
import React, { useState } from "react";
import { Project, CustomMetric } from "@/lib/types";
import { Laugh, MoreVertical, Edit, Trash2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import TooltipHelper from "@/components/ui/TooltipHelper";
import CustomMetricModal from "../CustomMetricModal";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Info } from "lucide-react";
interface DesirabilityCardProps {
  project: Project;
  projectMetrics: any;
  customMetrics: CustomMetric[];
  testingType: 'all' | 'prototype' | 'system';
  onAddCustomMetric?: (category: string, value: string, testingType: 'prototype' | 'system' | 'all') => void;
  onUpdateCustomMetric?: (id: string, category: string, value: string, testingType: 'prototype' | 'system' | 'all') => void;
  onDeleteCustomMetric?: (id: string) => void;
}
const DesirabilityCard: React.FC<DesirabilityCardProps> = ({
  project,
  projectMetrics,
  customMetrics,
  testingType,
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

  // Filter custom metrics based on the current testing type and exclude NPS duplicates
  const filteredMetrics = customMetrics.filter(metric => 
    (metric.testing_type === testingType || metric.testing_type === 'all' || !metric.testing_type ||
     (project.project_type === 'non-digital' && metric.testing_type === 'non-digital')) &&
    metric.category.toLowerCase() !== 'nps' // Exclude NPS custom metrics to avoid duplication
  );

  // Debug NPS data to understand what's being passed
  console.log('DesirabilityCard NPS Debug:', {
    latestNPS: projectMetrics?.latestNPS,
    hasData: projectMetrics?.latestNPS !== undefined && projectMetrics?.latestNPS !== null,
    testingType,
    allMetrics: projectMetrics
  });

  // Show NPS section when there's actual NPS data (including 0 as a valid score)
  const hasNPS = projectMetrics?.latestNPS !== undefined && projectMetrics?.latestNPS !== null;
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
  return <div className="bg-gray-50  p-6 rounded-lg relative h-96 flex flex-col">
      {onAddCustomMetric && <Button onClick={handleOpenAddModal} variant="ghost" size="icon" className="absolute top-4 right-4 p-0 h-8 w-8 z-10" scrollToTop={false}>
          <Plus className="h-5 w-5 text-neutral-500 hover:text-neutral-900" />
        </Button>}

      <div className="flex items-start mb-4">
        <div className="flex-shrink-0 p-2 bg-green-50 rounded">
          <Laugh className="h-5 w-5 text-green-600" />
        </div>
        <div className="ml-4">
          <h3 className="text-lg font-medium text-neutral-900 text-left">Desirability</h3>
        </div>
      </div>

      <ScrollArea className={`flex-1 pr-4 ${project.project_type !== 'non-digital' ? 'border-t border-border pt-3' : ''}`}>
        <div className="space-y-3">
          {/* Hide Look and Feel for non-digital projects */}
          {project.project_type !== 'non-digital' && (
            <div className="pb-2">
              <div className="flex items-center gap-1">
                <p className="text-neutral-600 text-sm text-left">Look and Feel</p>
                <TooltipHelper 
                  content={<div>How would you rate the look and feel of the system?<br /><span className="italic">Users responded: {projectMetrics.totalUsers || 0}</span></div>}
                />
              </div>
              <div className="flex items-baseline">
                <span className="font-bold text-neutral-900 text-xl">
                  {formatScore(projectMetrics.latestLookAndFeel)}
                </span>
                <span className="ml-2 text-sm text-neutral-500">/ 6</span>
              </div>
            </div>
          )}

          {/* Net Promoter Score (-100 to +100) */}
          {hasNPS && <div className="pb-2 border-t pt-2">
              <div className="flex items-center gap-1">
                <p className="text-neutral-600 text-sm text-left">Net Promoter Score</p>
                <TooltipHelper 
                  content={<div>How likely are you to recommend this system to others?<br /><span className="italic">Users responded: {projectMetrics.totalUsers || 0}</span></div>}
                />
              </div>
              <div className="flex items-baseline">
                <span className="font-bold text-neutral-900 text-xl">
                  {projectMetrics.latestNPS > 0 ? `+${formatScore(projectMetrics.latestNPS)}` : formatScore(projectMetrics.latestNPS)}
                </span>
                <span className="ml-2 text-sm text-neutral-500">(-100 to +100)</span>
              </div>
            </div>}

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
export default DesirabilityCard;