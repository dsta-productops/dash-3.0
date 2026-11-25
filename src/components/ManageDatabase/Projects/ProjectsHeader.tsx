
// @ts-nocheck
import React from "react";
import { Plus } from "lucide-react";
import CustomButton from "@/components/ui/CustomButton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface Chapter {
  id: string;
  name: string;
}

interface ProjectsHeaderProps {
  onAddProject: () => void;
  chapters: Chapter[];
  selectedChapterId: string;
  onChapterChange: (chapterId: string) => void;
}

const ProjectsHeader: React.FC<ProjectsHeaderProps> = ({ 
  onAddProject, 
  chapters, 
  selectedChapterId, 
  onChapterChange 
}) => {
  return (
    <div className="p-4 border-b border-gray-200">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-medium">Projects</h2>
        <CustomButton 
          variant="primary" 
          size="sm" 
          icon={<Plus className="h-4 w-4" />} 
          className="text-blue-600 bg-white font-normal text-sm hover:bg-gray-200" 
          onClick={onAddProject}
        >
          Add Project
        </CustomButton>
      </div>
      
      <div className="flex justify-end">
        <div className="w-64">
          <Select value={selectedChapterId} onValueChange={onChapterChange}>
            <SelectTrigger className="w-full border border-gray-300 rounded px-4 py-2">
              <SelectValue placeholder="Filter by chapter" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Chapters</SelectItem>
              {chapters.map(chapter => (
                <SelectItem key={chapter.id} value={chapter.id}>
                  {chapter.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
};

export default ProjectsHeader;
