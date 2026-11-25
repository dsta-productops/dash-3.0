
import React from "react";
import { Project } from "@/lib/types";
import { BookmarkTabs as Tabs, BookmarkTabsContent as TabsContent, BookmarkTabsList as TabsList, BookmarkTabsTrigger as TabsTrigger } from "@/components/ui/tabs-like-bookmark";

interface ProjectTabsProps {
  activeTab: 'prototypeTest' | 'systemTest' | 'testingSessions' | 'okr' | 'surveys' | 'baselineTest';
  setActiveTab: (tab: 'prototypeTest' | 'systemTest' | 'testingSessions' | 'okr' | 'surveys' | 'baselineTest') => void;
  project: Project;
  children: React.ReactNode;
}

const ProjectTabs: React.FC<ProjectTabsProps> = ({ activeTab, setActiveTab, project, children }) => {
  const isDigitalProject = project.project_type !== 'non-digital';

  const tabs = [
    ...(isDigitalProject ? [
      { id: 'baselineTest' as const, label: 'Baseline Test' },
      { id: 'prototypeTest' as const, label: 'Prototype Test' },
      { id: 'systemTest' as const, label: 'System Test' },
      { id: 'testingSessions' as const, label: 'Test Sessions' },
    ] : [
      { id: 'baselineTest' as const, label: 'Baseline Test' },
      { id: 'surveys' as const, label: 'Surveys' },
      { id: 'testingSessions' as const, label: 'Test Sessions' },
    ]),
    { id: 'okr' as const, label: 'OKR' },
  ];

  return (
    <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full px-0 bg-transparent">
      <TabsList className="mb-0 justify-start">
        {tabs.map(tab => (
          <TabsTrigger key={tab.id} value={tab.id}>
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
      
      {/* White div to close the gap */}
      <div className="h-px bg-white"></div>
      
      <TabsContent value={activeTab} className="px-4 pb-4 py-[16px]">
        <div>
          {children}
        </div>
      </TabsContent>
    </Tabs>
  );
};

export default ProjectTabs;
