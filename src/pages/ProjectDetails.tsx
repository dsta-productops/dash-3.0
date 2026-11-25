
// @ts-nocheck

import React, { useState, useEffect } from "react";
// @ts-ignore
import * as ReactRouterDOM from "react-router-dom";
import { fiscalYears } from "@/lib/data/fiscalYears";
import { chapters } from "@/lib/data";
import { useToast } from "@/hooks/use-toast";
import { trackActionGlobal } from "@/hooks/useActivityTracker";
import ProjectHeader from "@/components/ProjectDetails/ProjectHeader";
import ProjectTabs from "@/components/ProjectDetails/ProjectTabs";
import ProjectContent from "@/components/ProjectDetails/ProjectContent";
import BackButton from "@/components/ui/BackButton";

import { Project } from "@/lib/types";
import { fetchProjectData } from "@/services/projectService";

// Helper function to determine current fiscal year
const getCurrentFiscalYear = () => {
  const today = new Date();
  const currentMonth = today.getMonth() + 1; // JavaScript months are 0-indexed
  const currentYear = today.getFullYear();
  
  // If current date is between April and March, fiscal year starts in April of the current year
  // Otherwise, fiscal year started in April of the previous year
  const fiscalYearStart = currentMonth >= 4 ? currentYear : currentYear - 1;
  const fiscalYearId = `FY${fiscalYearStart.toString().slice(2)}-${(fiscalYearStart + 1).toString().slice(2)}`;
  
  // Find the matching fiscal year from our data
  const matchingYear = fiscalYears.find(y => y.id === fiscalYearId);
  
  // Return the matching year ID or default to the first fiscal year
  return matchingYear ? matchingYear.id : fiscalYears[0]?.id || '';
};

const ProjectDetails = () => {
  const { projectId } = ReactRouterDOM.useParams<{ projectId: string }>();
  const navigate = ReactRouterDOM.useNavigate();
  const location = ReactRouterDOM.useLocation();
  const [activeTab, setActiveTab] = useState<'prototypeTest' | 'systemTest' | 'testingSessions' | 'okr' | 'surveys'>('prototypeTest');
  const [selectedYear, setSelectedYear] = useState(getCurrentFiscalYear());
  const [selectedQuarter, setSelectedQuarter] = useState<string | null>(null);
  const [testingType, setTestingType] = useState<'all' | 'prototype' | 'system'>('all');
  const [projectData, setProjectData] = useState<Project | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [dateRange, setDateRange] = useState<{startDate?: string, endDate?: string}>({});
  const { toast } = useToast();
  
  useEffect(() => {
    const selectedYearObj = fiscalYears.find(y => y.id === selectedYear);
    
    if (selectedYearObj) {
      let startDate, endDate;
      
      if (selectedQuarter) {
        const selectedQuarterObj = selectedYearObj.quarters.find(q => q.id === selectedQuarter);
        if (selectedQuarterObj) {
          startDate = selectedQuarterObj.startDate;
          endDate = selectedQuarterObj.endDate;
        }
      } else {
        startDate = selectedYearObj.startDate;
        endDate = selectedYearObj.endDate;
      }
      
      setDateRange({ startDate, endDate });
      console.log(`Date range set to: ${startDate} - ${endDate}`);
    }
  }, [selectedYear, selectedQuarter]);
  
  useEffect(() => {
    if (activeTab === 'prototypeTest') {
      setTestingType('prototype');
    } else if (activeTab === 'systemTest') {
      setTestingType('system');
    }
  }, [activeTab]);
  
  useEffect(() => {
    const loadProjectData = async () => {
      if (!projectId) return;
      
      setIsLoading(true);
      trackActionGlobal("project_viewed", { projectId });
      try {
        const project = await fetchProjectData(projectId);
        setProjectData(project);
        // Set default tab for non-digital projects
        if (project?.project_type === 'non-digital') {
          setActiveTab('surveys');
        }
      } catch (error) {
        console.error("Error fetching project data:", error);
        const localProject = chapters.flatMap(chapter => chapter.projects).find(p => p.id === projectId);
        setProjectData(localProject || null);
        toast({
          title: "Error",
          description: "Failed to load project data. Using cached data instead.",
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
      }
    };
    
    loadProjectData();
  }, [projectId, toast]);
  
  const chapter = projectData?.chapterId 
    ? chapters.find(c => c.id === projectData.chapterId) 
    : null;
  
  if (isLoading) {
    return (
      <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/4"></div>
          <div className="h-32 bg-gray-200 rounded"></div>
          <div className="h-64 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }
  
  if (!projectData) {
    return (
      <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
        <h1 className="text-3xl font-bold text-neutral-900 mb-4">Project Not Found</h1>
        <p className="text-neutral-600 mb-8">The project you're looking for doesn't exist.</p>
        <button 
          className="bg-[#1b65f8] text-white px-4 py-2 rounded-md hover:bg-[#1b65f8]/90"
          onClick={() => navigate('/')}
        >
          Go Home
        </button>
      </div>
    );
  }
  
  const formatDate = (dateString: string | null) => {
    if (!dateString) return "Never";
    
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };
  
  const hasTestingData = projectData.lastTested !== null;
  
  const getTestStatsByType = (type: 'all' | 'prototype' | 'system') => {
    if (type === 'all') {
      return {
        totalTests: projectData.metrics.sus.length,
        totalUsers: projectData.metrics.sus.reduce((sum, metric) => sum + (metric.testUsers || 0), 0),
      };
    } else {
      const filteredTests = projectData.metrics.sus.filter(metric => 
        metric.testType === type);
      return {
        totalTests: filteredTests.length,
        totalUsers: filteredTests.reduce((sum, metric) => sum + (metric.testUsers || 0), 0),
      };
    }
  };
  
  const stats = getTestStatsByType(testingType);
  
  const handleBackNavigation = () => {
    const referrer = location.state?.from;
    
    if (referrer === 'portfolio-metrics') {
      // Get portfolio ID from the project data
      if (projectData?.portfolioId) {
        navigate(`/portfolio/${projectData.portfolioId}`);
      } else {
        navigate('/');
      }
    } else if (referrer === 'chapter-metrics') {
      // Get chapter ID from the project data
      if (projectData?.chapterId) {
        navigate(`/chapter/${projectData.chapterId}`);
      } else {
        navigate('/');
      }
    } else if (referrer === 'surveys') {
      navigate('/surveys');
    } else if (referrer === 'manage-database') {
      navigate('/manage-database');
    } else {
      // Default fallback - go back in browser history
      navigate(-1);
    }
  };
  
  return (
    <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      <div className="mb-6">
        <BackButton onClick={handleBackNavigation} />
      </div>
      
      <ProjectHeader 
        project={projectData} 
        chapter={chapter} 
        formatDate={formatDate}
        totalTests={stats.totalTests}
        totalUsers={stats.totalUsers}
        navigate={navigate}
        onProjectUpdated={() => {
          // Re-fetch project data
          if (projectId) {
            fetchProjectData(projectId).then(setProjectData).catch(console.error);
          }
        }}
      />

      <ProjectTabs 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        project={projectData}
      >
        <ProjectContent 
          activeTab={activeTab}
          project={projectData}
          hasTestingData={hasTestingData}
          testingType={testingType}
          navigate={navigate}
          yearStartDate={dateRange.startDate}
          yearEndDate={dateRange.endDate}
          selectedYear={selectedYear}
          setSelectedYear={setSelectedYear}
          selectedQuarter={selectedQuarter}
          setSelectedQuarter={setSelectedQuarter}
          setTestingType={setTestingType}
        />
      </ProjectTabs>
    </div>
  );
};

export default ProjectDetails;
