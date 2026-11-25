
// @ts-nocheck
import React from "react";
import { Project } from "@/lib/types";
import { NavigateFunction } from "react-router-dom";
import ProjectMetricsSection from "./ProjectMetrics/ProjectMetricsSection";
import ProjectTestingSessions from "./ProjectTestingSessions";
import OKRTabContent from "./OKRTab/OKRTabContent";
import NonDigitalProjectMetrics from "./NonDigitalProjectMetrics";
import BaselineTestTab from "./BaselineTestTab";
import { useSystemTestMetrics } from "./hooks/useSystemTestMetrics";
import FilterSection from "@/components/Home/FilterSection";

interface ProjectContentProps {
  activeTab: 'prototypeTest' | 'systemTest' | 'testingSessions' | 'okr' | 'surveys' | 'baselineTest';
  project: Project;
  hasTestingData: boolean;
  testingType: 'all' | 'prototype' | 'system';
  navigate: NavigateFunction;
  yearStartDate?: string;
  yearEndDate?: string;
  selectedYear: string;
  setSelectedYear: (value: string) => void;
  selectedQuarter: string | null;
  setSelectedQuarter: (value: string | null) => void;
  setTestingType: (value: 'all' | 'prototype' | 'system') => void;
}

const ProjectContent: React.FC<ProjectContentProps> = ({
  activeTab,
  project,
  hasTestingData,
  testingType,
  navigate,
  yearStartDate,
  yearEndDate,
  selectedYear,
  setSelectedYear,
  selectedQuarter,
  setSelectedQuarter,
  setTestingType
}) => {
  // For non-digital projects, show metrics similar to prototype test for digital projects
  if (project.project_type === 'non-digital') {
    if (activeTab === 'okr') {
      return <OKRTabContent projectId={project.id} />;
    }

    if (activeTab === 'baselineTest') {
      return (
        <div>
          <FilterSection 
            selectedYearId={selectedYear}
            setSelectedYearId={setSelectedYear}
            selectedQuarterId={selectedQuarter}
            setSelectedQuarterId={setSelectedQuarter}
            selectedTestingType={testingType}
            setSelectedTestingType={setTestingType}
          />
          <BaselineTestTab 
            projectId={project.id}
            projectType={project.project_type}
            yearStartDate={yearStartDate}
            yearEndDate={yearEndDate}
          />
        </div>
      );
    }
    
    if (activeTab === 'testingSessions') {
      // For test sessions tab, show the same test sessions component as digital projects
      return (
        <div>
          <FilterSection 
            selectedYearId={selectedYear}
            setSelectedYearId={setSelectedYear}
            selectedQuarterId={selectedQuarter}
            setSelectedQuarterId={setSelectedQuarter}
            selectedTestingType={testingType}
            setSelectedTestingType={setTestingType}
          />
          <ProjectTestingSessions 
            projectId={project.id}
            projectType={project.project_type}
            yearStartDate={yearStartDate}
            yearEndDate={yearEndDate}
          />
        </div>
      );
    }
    
    if (activeTab === 'surveys') {
      // For surveys tab, show detailed test metrics section only (like prototype test)
      return (
        <div>
          <FilterSection 
            selectedYearId={selectedYear}
            setSelectedYearId={setSelectedYear}
            selectedQuarterId={selectedQuarter}
            setSelectedQuarterId={setSelectedQuarter}
            selectedTestingType={testingType}
            setSelectedTestingType={setTestingType}
          />
          <ProjectMetricsSection
            project={project}
            hasTestingData={hasTestingData}
            testingType={testingType}
            navigate={navigate}
            yearStartDate={yearStartDate}
            yearEndDate={yearEndDate}
            systemSUS={null}
            systemCSAT={null}
            systemLookAndFeel={null}
            systemPerformance={null}
            systemTotalUsers={0}
            systemUserNeeds={null}
            systemTotalSurveys={0}
          />
        </div>
      );
    }
    
    // For main tab (prototypeTest/Scorecards), show metrics like prototype test does for digital projects
    if (activeTab === 'prototypeTest') {
      return (
        <div>
          <FilterSection 
            selectedYearId={selectedYear}
            setSelectedYearId={setSelectedYear}
            selectedQuarterId={selectedQuarter}
            setSelectedQuarterId={setSelectedQuarter}
            selectedTestingType={testingType}
            setSelectedTestingType={setTestingType}
          />
          <ProjectMetricsSection
            project={project}
            hasTestingData={hasTestingData}
            testingType={testingType}
            navigate={navigate}
            yearStartDate={yearStartDate}
            yearEndDate={yearEndDate}
            systemSUS={null}
            systemCSAT={null}
            systemLookAndFeel={null}
            systemPerformance={null}
            systemTotalUsers={0}
            systemUserNeeds={null}
            systemTotalSurveys={0}
          />
        </div>
      );
    }
    
    // Fallback - this shouldn't happen with current tab configuration
    return <NonDigitalProjectMetrics project={project} />;
  }

  // Fetch system test metrics when viewing system test tab (only for digital projects)
  const { 
    systemSUS, 
    systemCSAT, 
    systemCSATScore,
    systemCSATResponseCount,
    lookAndFeel, 
    performance,
    userNeeds,
    totalUsers,
    totalSurveys
  } = useSystemTestMetrics(
    project.id,
    activeTab === 'systemTest',
    yearStartDate,
    yearEndDate
  );
  
  // Console log date range and testing metrics for debugging
  React.useEffect(() => {
    console.log(`ProjectContent: Year Range - ${yearStartDate} to ${yearEndDate}`);
    console.log(`Active Tab: ${activeTab}, Testing Type: ${testingType}`);
    if (activeTab === 'systemTest') {
      console.log(`System Metrics - SUS: ${systemSUS}, CSAT: ${systemCSAT}`);
      console.log(`Look and Feel: ${lookAndFeel}, Performance: ${performance}`);
      console.log(`Total Users: ${totalUsers}, Total Surveys: ${totalSurveys}`);
    }
  }, [activeTab, testingType, yearStartDate, yearEndDate, systemSUS, systemCSAT, lookAndFeel, performance, totalUsers, totalSurveys]);
  if (activeTab === 'baselineTest') {
    return (
      <div>
        <FilterSection 
          selectedYearId={selectedYear}
          setSelectedYearId={setSelectedYear}
          selectedQuarterId={selectedQuarter}
          setSelectedQuarterId={setSelectedQuarter}
          selectedTestingType={testingType}
          setSelectedTestingType={setTestingType}
        />
        <BaselineTestTab 
          projectId={project.id}
          projectType={project.project_type}
          yearStartDate={yearStartDate}
          yearEndDate={yearEndDate}
        />
      </div>
    );
  }

  if (activeTab === 'testingSessions') {
    return (
      <div>
        <FilterSection 
          selectedYearId={selectedYear}
          setSelectedYearId={setSelectedYear}
          selectedQuarterId={selectedQuarter}
          setSelectedQuarterId={setSelectedQuarter}
          selectedTestingType={testingType}
          setSelectedTestingType={setTestingType}
        />
        <ProjectTestingSessions 
          projectId={project.id}
          projectType={project.project_type}
          yearStartDate={yearStartDate}
          yearEndDate={yearEndDate}
        />
      </div>
    );
  }
  
  if (activeTab === 'okr') {
    return <OKRTabContent projectId={project.id} />;
  }

  return (
    <div>
      <FilterSection 
        selectedYearId={selectedYear}
        setSelectedYearId={setSelectedYear}
        selectedQuarterId={selectedQuarter}
        setSelectedQuarterId={setSelectedQuarter}
        selectedTestingType={testingType}
        setSelectedTestingType={setTestingType}
      />
      <ProjectMetricsSection
        project={project}
        hasTestingData={hasTestingData}
        testingType={testingType}
        navigate={navigate}
        yearStartDate={yearStartDate}
        yearEndDate={yearEndDate}
        systemSUS={systemSUS}
        systemCSAT={systemCSAT}
        systemCSATScore={systemCSATScore}
        systemCSATResponseCount={systemCSATResponseCount}
        systemLookAndFeel={lookAndFeel}
        systemPerformance={performance}
        systemTotalUsers={totalUsers}
        systemUserNeeds={userNeeds}
        systemTotalSurveys={totalSurveys}
      />
    </div>
  );
};

export default ProjectContent;
