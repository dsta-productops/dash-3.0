
// @ts-nocheck

import React from "react";
import { format } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

interface ProjectDetailsStepProps {
  selectedChapterId: string;
  setSelectedChapterId: (value: string) => void;
  selectedProjectId: string;
  setSelectedProjectId: (value: string) => void;
  testDate: string;
  setTestDate: (value: string) => void;
  sessionRemarks: string;
  setSessionRemarks: (value: string) => void;
  chapters: { id: string; name: string }[];
  projects: { id: string; name: string; chapter_id: string; project_type?: string }[];
}

const MAX_REMARKS_LENGTH = 200;

const ProjectDetailsStep: React.FC<ProjectDetailsStepProps> = ({
  selectedChapterId,
  setSelectedChapterId,
  selectedProjectId,
  setSelectedProjectId,
  testDate,
  setTestDate,
  sessionRemarks,
  setSessionRemarks,
  chapters,
  projects
}) => {
  const handleRemarksChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    if (value.length <= MAX_REMARKS_LENGTH) {
      setSessionRemarks(value);
    }
  };

  // Convert string date to Date object for the calendar - ensure UTC to avoid timezone issues
  const selectedDate = testDate ? new Date(testDate + 'T12:00:00.000Z') : undefined;

  // Handle date selection from calendar
  const handleDateSelect = (date: Date | undefined) => {
    if (date) {
      // Get the local date components to avoid timezone issues
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const formattedDate = `${year}-${month}-${day}`;
      setTestDate(formattedDate);
    }
  };

  return (
    <div className="space-y-4">
      {/* Chapter selection */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1 text-left">
          Chapter <span className="text-red-500">*</span>
        </label>
        <Select value={selectedChapterId} onValueChange={(value) => {
          setSelectedChapterId(value);
          setSelectedProjectId(""); // Reset project when chapter changes
        }} required>
          <SelectTrigger className="w-full border border-gray-300 rounded px-4 py-2">
            <SelectValue placeholder="Select a Chapter" />
          </SelectTrigger>
          <SelectContent>
            {chapters.filter(ch => !ch.name.toLowerCase().includes('benchmark')).map((chapter) => (
              <SelectItem key={chapter.id} value={chapter.id}>
                {chapter.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Project selection */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1 text-left">
          Project <span className="text-red-500">*</span>
        </label>
        <Select value={selectedProjectId} onValueChange={setSelectedProjectId} disabled={!selectedChapterId} required>
          <SelectTrigger className="w-full border border-gray-300 rounded px-4 py-2">
            <SelectValue placeholder="Select a Project" />
          </SelectTrigger>
          <SelectContent>
            {projects
              .filter(project => project.project_type === 'digital' || !project.project_type)
              .map((project) => (
              <SelectItem key={project.id} value={project.id}>
                {project.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {selectedChapterId && projects.filter(p => p.project_type === 'digital' || !p.project_type).length === 0 && (
          <p className="mt-2 text-sm text-amber-600 text-left">
            No active digital projects in this chapter. Please create a digital project first.
          </p>
        )}
      </div>

      {/* Test Date */}
      <div>
        <label htmlFor="testDate" className="block text-sm font-medium text-gray-700 mb-1 text-left">
          Test Date <span className="text-red-500">*</span>
        </label>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant={"outline"}
              className={cn(
                "w-full justify-start text-left font-normal border border-gray-300 hover:bg-gray-50",
                !selectedDate && "text-muted-foreground"
              )}
            >
              <CalendarIcon className="mr-2 h-4 w-4" />
              {selectedDate ? format(selectedDate, "PPP") : <span>Pick a date</span>}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={selectedDate}
              onSelect={handleDateSelect}
              initialFocus
              className="p-3 pointer-events-auto"
            />
          </PopoverContent>
        </Popover>
      </div>

      {/* Session Remarks */}
      <div>
        <label htmlFor="sessionRemarks" className="block text-sm font-medium text-gray-700 mb-1 text-left">
          Session Remarks <span className="text-red-500">*</span>
        </label>
        <div className="relative">
          <textarea
            id="sessionRemarks"
            rows={3}
            placeholder="Add information about the testing session"
            value={sessionRemarks}
            onChange={handleRemarksChange}
            maxLength={MAX_REMARKS_LENGTH}
            className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            required
          />
          <div className="text-xs text-gray-500 text-right mt-1">
            {MAX_REMARKS_LENGTH - sessionRemarks.length} characters left
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProjectDetailsStep;
