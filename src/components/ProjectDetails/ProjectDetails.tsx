
// @ts-nocheck
import React, { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { chapters, fiscalYears } from "@/lib/data";
import BackButton from "@/components/ui/BackButton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import FilterSection from "@/components/Home/FilterSection";
import { useToast } from "@/hooks/use-toast";
import ProjectContent from "./ProjectContent";
import ProjectTabs from "./ProjectTabs";

const ProjectDetails = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  
  // Find the project first
  const project = chapters.flatMap(chapter => chapter.projects).find(p => p.id === projectId);
  
  const [activeTab, setActiveTab] = useState<'prototypeTest' | 'systemTest' | 'testingSessions' | 'okr' | 'surveys' | 'baselineTest'>(() => {
    // Set default tab based on project type
    return project?.project_type === 'non-digital' ? 'surveys' : 'prototypeTest';
  });
  const [selectedYear, setSelectedYear] = useState(fiscalYears[0]?.id || '');
  const [selectedQuarter, setSelectedQuarter] = useState<string | null>(null);
  const [testingType, setTestingType] = useState<'all' | 'prototype' | 'system'>('all');
  const { toast } = useToast();
  if (!project) {
    return (
      <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
        <h1 className="text-3xl font-bold text-neutral-900 mb-4">Project Not Found</h1>
        <p className="text-neutral-600 mb-8">The project you're looking for doesn't exist.</p>
        <Button variant="default" onClick={() => navigate('/')}>
          Go Home
        </Button>
      </div>
    );
  }
  
  // Find the chapter
  const chapter = chapters.find(c => c.id === project.chapterId);
  
  // Format date
  const formatDate = (dateString: string | null) => {
    if (!dateString) return "Never";
    
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };
  
  // Check if project has testing data
  const hasTestingData = project.lastTested !== null;
  
  // Count total test sessions
  const totalTests = project.metrics.sus.length;
  
  // Count total test users
  const totalUsers = project.metrics.sus.reduce((sum, metric) => sum + (metric.testUsers || 0), 0);
  
  const isDigitalProject = project.project_type !== 'non-digital';
  
  return (
    <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      {/* Breadcrumb and back button */}
      <div className="flex flex-wrap items-center justify-between mb-6">
        <div className="flex items-center space-x-4 mb-4 md:mb-0">
          <BackButton />
          
          <div className="flex items-center space-x-2 text-sm text-neutral-500">
            <span onClick={() => navigate('/')} className="cursor-pointer hover:text-[#1b65f8]">Home</span>
            <span>/</span>
            <span onClick={() => navigate(`/chapter/${project.chapterId}`)} className="cursor-pointer hover:text-[#1b65f8]">
              {chapter?.name || "Chapter"}
            </span>
            <span>/</span>
            <span className="text-neutral-900">{project.name}</span>
          </div>
        </div>
      </div>
      
      {/* Project header */}
      <div className="bg-white border border-gray-200 rounded-lg p-6 mb-8">
        <div className="flex flex-wrap justify-between">
          <div>
            <div className="flex items-center mb-2">
              <h1 className="text-2xl font-bold text-neutral-900 mr-3 text-left">{project.name}</h1>
              {project.isArchived && (
                <Badge variant="secondary">Archived</Badge>
              )}
              <Badge variant={isDigitalProject ? "default" : "outline"} className="ml-2">
                {isDigitalProject ? "Digital" : "Non-digital"}
              </Badge>
            </div>
            <p className="text-neutral-600 text-left">
              {chapter?.name} • {isDigitalProject ? `${totalTests} test sessions • ${totalUsers} users engaged • Last tested: ${formatDate(project.lastTested)}` : 'Custom project metrics'}
            </p>
          </div>
        </div>
      </div>
      
      {/* Filter Section - only show for digital projects */}
      {isDigitalProject && (
        <div className="mb-6">
          <FilterSection 
            selectedYearId={selectedYear}
            setSelectedYearId={setSelectedYear}
            selectedQuarterId={selectedQuarter}
            setSelectedQuarterId={setSelectedQuarter}
            selectedTestingType={testingType}
            setSelectedTestingType={setTestingType}
          />
        </div>
      )}
      
      {/* Tabs */}
      <ProjectTabs 
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        project={project}
      />
      
      {/* Tab content */}
      <ProjectContent
        activeTab={activeTab}
        project={project}
        hasTestingData={hasTestingData}
        testingType={testingType}
        navigate={navigate}
        yearStartDate={selectedYear ? fiscalYears.find(fy => fy.id === selectedYear)?.startDate : undefined}
        yearEndDate={selectedYear ? fiscalYears.find(fy => fy.id === selectedYear)?.endDate : undefined}
        selectedYear={selectedYear}
        setSelectedYear={setSelectedYear}
        selectedQuarter={selectedQuarter}
        setSelectedQuarter={setSelectedQuarter}
        setTestingType={setTestingType}
      />
    </div>
  );
};

export default ProjectDetails;
