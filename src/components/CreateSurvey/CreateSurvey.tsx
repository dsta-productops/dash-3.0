// @ts-nocheck
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Calendar as CalendarIcon } from "lucide-react";
import CustomButton from "@/components/ui/CustomButton";
import { TestingType } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import SurveyLinkModal from "./SurveyLinkModal";
import { supabase } from "@/integrations/supabase/client";

// Define missing types
interface Chapter {
  id: string;
  name: string;
}
interface Project {
  id: string;
  name: string;
  chapter_id: string;
  project_type?: string;
}

// Use imported DateRange interface from react-day-picker
interface DateRangeType {
  from: Date;
  to?: Date;
}
const MAX_REMARKS_LENGTH = 200;
const CreateSurvey = () => {
  const navigate = useNavigate();
  const {
    toast
  } = useToast();
  const [selectedChapter, setSelectedChapter] = useState<string>("");
  const [selectedProject, setSelectedProject] = useState<string>("");
  const [dateRange, setDateRange] = useState<DateRangeType | undefined>({
    from: new Date(),
    to: new Date(new Date().setDate(new Date().getDate() + 7))
  });
  const [testingType, setTestingType] = useState<TestingType>("prototype");
  const [additionalRemarks, setAdditionalRemarks] = useState<string>("");
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [surveyLink, setSurveyLink] = useState("");
  const [selectedProjectName, setSelectedProjectName] = useState("");
  const [surveyId, setSurveyId] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedChapterName, setSelectedChapterName] = useState("");
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [filteredProjects, setFilteredProjects] = useState<Project[]>([]);

  // Fetch chapters and projects from the database
  useEffect(() => {
    const fetchChaptersAndProjects = async () => {
      try {
        // Fetch chapters
        const {
          data: chaptersData,
          error: chaptersError
        } = await supabase.from('chapters').select('*').order('name');
        if (chaptersError) throw chaptersError;

        // Fetch projects
        const {
          data: projectsData,
          error: projectsError
        } = await supabase.from('projects').select('*').eq('project_status', 'active').order('name');
        if (projectsError) throw projectsError;
        setChapters((chaptersData || []).filter((ch: any) => !ch.name.toLowerCase().includes('benchmark')));
        setProjects(projectsData || []);
      } catch (error) {
        console.error("Error fetching chapters and projects:", error);
        toast({
          title: "Error",
          description: "Failed to load chapters and projects.",
          variant: "destructive"
        });
      }
    };
    fetchChaptersAndProjects();
  }, [toast]);

  // Filter projects when selected chapter changes
  useEffect(() => {
    if (selectedChapter) {
      const filtered = projects.filter(p => p.chapter_id === selectedChapter && (p.project_type === 'digital' || !p.project_type));
      setFilteredProjects(filtered);
    } else {
      setFilteredProjects([]);
    }
  }, [selectedChapter, projects]);

  // Update project name when project changes
  useEffect(() => {
    if (selectedProject) {
      const project = projects.find(p => p.id === selectedProject);
      if (project) {
        setSelectedProjectName(project.name);
      }
    }
  }, [selectedProject, projects]);

  // Update chapter name when chapter changes
  useEffect(() => {
    if (selectedChapter) {
      const chapter = chapters.find(c => c.id === selectedChapter);
      if (chapter) {
        setSelectedChapterName(chapter.name);
      }
    }
  }, [selectedChapter, chapters]);
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedChapter || !selectedProject || !dateRange?.from || !dateRange?.to || !additionalRemarks.trim()) {
      toast({
        title: "Missing Information",
        description: "Please complete all required fields before submitting.",
        variant: "destructive"
      });
      return;
    }
    setIsSubmitting(true);
    try {
      // Save survey to Supabase
      const {
        data,
        error
      } = await supabase.from('surveys').insert({
        project_id: selectedProject,
        project_name: selectedProjectName,
        chapter_id: selectedChapter,
        chapter_name: selectedChapterName,
        testing_type: testingType,
        start_date: dateRange.from.toISOString(),
        end_date: dateRange.to.toISOString(),
        remarks: additionalRemarks // Store additional remarks in the remarks column
      }).select();
      if (error) throw error;

      // Generate survey link with the new ID
      const newSurveyId = data?.[0]?.id;
      if (newSurveyId) {
        setSurveyId(newSurveyId);
        const baseUrl = window.location.origin;
        const generatedLink = `${baseUrl}/survey?id=${newSurveyId}&type=${testingType}&name=${encodeURIComponent(selectedProjectName)}`;
        setSurveyLink(generatedLink);

        // Show the QR modal
        setShowLinkModal(true);
        toast({
          title: "Survey Created",
          description: "Your survey has been created successfully."
        });
      } else {
        throw new Error("Failed to get survey ID");
      }
    } catch (error) {
      console.error("Error creating survey:", error);
      toast({
        title: "Error",
        description: "There was a problem creating your survey. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsSubmitting(false);
    }
  };
  const handleModalClose = () => {
    setShowLinkModal(false);
    // Navigate to the surveys page after creating a survey
    navigate('/surveys');
  };
  const handleRemarksChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    if (value.length <= MAX_REMARKS_LENGTH) {
      setAdditionalRemarks(value);
    }
  };
  return <div className="container max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      <div className="mb-8 text-left">
        <h1 className="text-2xl mb-1 font-semibold">Create Test Session</h1>
        <p className="text-gray-600">Set up a new session for user testing</p>
      </div>
      
      <div className="bg-white border border-gray-200 rounded-lg p-6 shadow-sm">
        <form onSubmit={handleSubmit}>
          {/* Testing Type Selector */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-3 text-left">
              Testing Type
            </label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className={`border rounded-lg p-4 cursor-pointer transition-colors ${testingType === "prototype" ? "border-[#1b65f8] bg-blue-50" : "border-gray-200 hover:bg-gray-50"}`} onClick={() => setTestingType("prototype")}>
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-medium mb-1">Prototype Testing</h3>
                    <p className="text-sm text-gray-600">
                      For early designs and mock-ups. Uses UMUX-Lite questions for projected SUS.
                    </p>
                  </div>
                  
                </div>
              </div>
              
              <div className={`border rounded-lg p-4 cursor-pointer transition-colors ${testingType === "system" ? "border-[#1b65f8] bg-blue-50" : "border-gray-200 hover:bg-gray-50"}`} onClick={() => setTestingType("system")}>
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-medium mb-1">System Testing</h3>
                    <p className="text-sm text-gray-600">For developed prototypes and systems. Uses 10 SUS questions for comprehensive usability metrics.</p>
                  </div>
                  
                </div>
              </div>
            </div>
          </div>
          
          {/* Chapter selection */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-1 text-left">
              Chapter <span className="text-red-500">*</span>
            </label>
            <Select value={selectedChapter} onValueChange={value => {
            setSelectedChapter(value);
            setSelectedProject(""); // Reset project when chapter changes
          }} required>
              <SelectTrigger className="w-full border border-gray-300 rounded px-4 py-2">
                <SelectValue placeholder="Select a Chapter" />
              </SelectTrigger>
              <SelectContent>
                {chapters.map(chapter => <SelectItem key={chapter.id} value={chapter.id}>{chapter.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          
          {/* Project selection */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-1 text-left">
              Project <span className="text-red-500">*</span>
            </label>
            <Select value={selectedProject} onValueChange={setSelectedProject} disabled={!selectedChapter} required>
              <SelectTrigger className="w-full border border-gray-400 rounded px-4 py-2">
                <SelectValue placeholder="Select a Project" />
              </SelectTrigger>
              <SelectContent>
                {filteredProjects.map(project => <SelectItem key={project.id} value={project.id}>{project.name}</SelectItem>)}
              </SelectContent>
            </Select>
            {selectedChapter && filteredProjects.length === 0 && <p className="mt-2 text-sm text-amber-600 text-left">No active projects in this chapter. Please create a project first.</p>}
          </div>
          
          {/* Date range selector with single calendar */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-1 text-left">
              Testing Period <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !dateRange && "text-muted-foreground")}>
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {dateRange?.from ? dateRange.to ? <>
                          {format(dateRange.from, "LLL dd, y")} - {format(dateRange.to, "LLL dd, y")}
                        </> : format(dateRange.from, "LLL dd, y") : <span>Pick a date range</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent initialFocus mode="range" defaultMonth={dateRange?.from} selected={dateRange} onSelect={setDateRange} numberOfMonths={2} className="p-3 pointer-events-auto" />
                </PopoverContent>
              </Popover>
            </div>
          </div>
          
          {/* Session remarks - now required */}
          <div className="mb-8">
            <label htmlFor="remarks" className="block text-sm font-medium text-gray-700 mb-1 text-left">
              Session Remarks <span className="text-red-500">*</span>
            </label>
            <div className="relative max-w-[500px]">
              <textarea id="remarks" rows={3} placeholder="Add information about the testing session" value={additionalRemarks} onChange={handleRemarksChange} maxLength={MAX_REMARKS_LENGTH} required className="w-full border border-gray-400 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"></textarea>
              <div className="text-xs text-gray-500 text-right mt-1">
                {MAX_REMARKS_LENGTH - additionalRemarks.length} characters left
              </div>
            </div>
          </div>
          
          {/* Submit button */}
          <div className="flex justify-end">
            <CustomButton variant="outline" type="button" onClick={() => navigate(-1)} className="mr-3">
              Cancel
            </CustomButton>
            <CustomButton variant="primary" type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Creating..." : "Create Session"}
            </CustomButton>
          </div>
        </form>
      </div>
      
      {/* QR Code Modal */}
      <SurveyLinkModal isOpen={showLinkModal} onClose={handleModalClose} projectName={selectedProjectName} surveyLink={surveyLink} testingType={testingType} surveyId={surveyId} />
    </div>;
};
export default CreateSurvey;