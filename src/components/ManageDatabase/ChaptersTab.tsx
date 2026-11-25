// @ts-nocheck
import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Plus, Edit } from "lucide-react";
import CustomButton from "@/components/ui/CustomButton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import AddChapterModal from "./AddChapterModal";
import EditChapterModal from "./EditChapterModal";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
interface Portfolio {
  id: string;
  name: string;
  chapter_id: string;
}
interface Programme {
  id: string;
  name: string;
  portfolio_id: string;
}
interface Chapter {
  id: string;
  name: string;
  projects: Project[];
  portfolios: Portfolio[];
  programmes: Programme[];
  totalUsers: number;
  teamMembers: number;
}
interface Project {
  id: string;
  name: string;
  chapterId: string;
  isArchived: boolean;
}
const ChaptersTab: React.FC = () => {
  const { canEdit } = useAuth();
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [selectedChapter, setSelectedChapter] = useState<Chapter | null>(null);
  const fetchChapters = async () => {
    setIsLoading(true);
    try {
      // Fetch chapters
      const {
        data: chaptersData,
        error: chaptersError
      } = await supabase.from('chapters').select('*');
      if (chaptersError) throw chaptersError;

      // Fetch projects
      const {
        data: projectsData,
        error: projectsError
      } = await supabase.from('projects').select('*');
      if (projectsError) throw projectsError;

      // Fetch portfolios
      const {
        data: portfoliosData,
        error: portfoliosError
      } = await supabase.from('portfolios').select('*');
      if (portfoliosError) throw portfoliosError;

      // Fetch programmes
      const {
        data: programmesData,
        error: programmesError
      } = await supabase.from('programmes').select('*');
      if (programmesError) throw programmesError;

      // Fetch all surveys to count users
      const {
        data: surveysData,
        error: surveysError
      } = await supabase.from('surveys').select('id, chapter_id');
      if (surveysError) throw surveysError;

      // Fetch all survey responses to count total users per survey
      const {
        data: responsesData,
        error: responsesError
      } = await supabase.from('survey_responses').select('id, survey_id');
      if (responsesError) throw responsesError;

      // Fetch team members from nominal roll
      const {
        data: nominalRollData,
        error: nominalRollError
      } = await supabase.from('nominal_roll').select('chapter');
      if (nominalRollError) throw nominalRollError;

      // Create a map of survey_id -> chapter_id
      const surveyChapterMap: Record<string, string> = {};
      surveysData?.forEach(survey => {
        surveyChapterMap[survey.id] = survey.chapter_id;
      });

      // Count users per chapter
      const chapterUsersCount: Record<string, number> = {};
      responsesData?.forEach(response => {
        const chapterId = surveyChapterMap[response.survey_id];
        if (chapterId) {
          chapterUsersCount[chapterId] = (chapterUsersCount[chapterId] || 0) + 1;
        }
      });

      // Count team members per chapter
      const chapterTeamMembersCount: Record<string, number> = {};
      nominalRollData?.forEach(member => {
        const chapterName = member.chapter;
        if (chapterName) {
          chapterTeamMembersCount[chapterName] = (chapterTeamMembersCount[chapterName] || 0) + 1;
        }
      });

      // Create portfolio map by chapter_id
      const portfoliosByChapter: Record<string, Portfolio[]> = {};
      portfoliosData?.forEach(portfolio => {
        if (!portfoliosByChapter[portfolio.chapter_id]) {
          portfoliosByChapter[portfolio.chapter_id] = [];
        }
        portfoliosByChapter[portfolio.chapter_id].push(portfolio);
      });

      // Create programme map by portfolio_id and then by chapter
      const programmesByChapter: Record<string, Programme[]> = {};
      programmesData?.forEach(programme => {
        // Find which chapter this programme belongs to through its portfolio
        const portfolio = portfoliosData?.find(p => p.id === programme.portfolio_id);
        if (portfolio) {
          if (!programmesByChapter[portfolio.chapter_id]) {
            programmesByChapter[portfolio.chapter_id] = [];
          }
          programmesByChapter[portfolio.chapter_id].push(programme);
        }
      });

      // Process and combine the data
      const chapterMap = chaptersData.map(chapter => {
        const chapterProjects = projectsData.filter(project => project.chapter_id === chapter.id).map(project => ({
          id: project.id,
          name: project.name,
          chapterId: project.chapter_id,
          isArchived: project.is_archived || false
        }));
        const chapterPortfolios = portfoliosByChapter[chapter.id] || [];
        const chapterProgrammes = programmesByChapter[chapter.id] || [];
        return {
          id: chapter.id,
          name: chapter.name,
          projects: chapterProjects,
          portfolios: chapterPortfolios,
          programmes: chapterProgrammes,
          totalUsers: chapterUsersCount[chapter.id] || 0,
          teamMembers: chapterTeamMembersCount[chapter.name] || 0
        };
      }).filter(ch => !ch.name.toLowerCase().includes('benchmark')).sort((a, b) => a.name.localeCompare(b.name)); // Sort chapters A-Z

      setChapters(chapterMap);
    } catch (error) {
      console.error("Error fetching chapters:", error);
      toast.error("Failed to load chapters");
    } finally {
      setIsLoading(false);
    }
  };
  useEffect(() => {
    fetchChapters();
  }, []);
  const handleEditChapter = (chapter: Chapter) => {
    setSelectedChapter(chapter);
    setEditModalOpen(true);
  };
  return <div className="space-y-6">
      {/* Section Header */}
      <div className="flex justify-end items-center">
        {canEdit && (
          <CustomButton variant="text" size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setModalOpen(true)} className="text-blue-600 font-normal text-sm hover:bg-gray-200 bg-transparent border-none hover:text-blue-800">
            Add Chapter
          </CustomButton>
        )}
      </div>
      
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-[200px] bg-gray-200 font-semibold">Chapter Name</TableHead>
                <TableHead className="text-left w-60 bg-gray-200  font-semibold">Portfolios</TableHead>
                <TableHead className="text-left bg-gray-200 font-semibold">Programmes</TableHead>
                <TableHead className="text-left bg-gray-200 py-[8px] font-semibold">Active Projects</TableHead>
                <TableHead className="text-left bg-gray-200 font-semibold">Archived Projects</TableHead>
                <TableHead className="text-left bg-gray-200 font-semibold">Total Users</TableHead>
                <TableHead className="text-left bg-gray-200 font-semibold">
              </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? <TableRow>
                  <TableCell colSpan={7} className="text-center py-10">
                    Loading chapters...
                  </TableCell>
                </TableRow> : chapters.length > 0 ? chapters.map(chapter => {
              const activeProjects = chapter.projects.filter(p => !p.isArchived).length;
              const archivedProjects = chapter.projects.filter(p => p.isArchived).length;
              return <TableRow key={chapter.id}>
                      <TableCell className="font-medium text-left">
                        <Link to={`/chapter/${chapter.id}`} className="text-[#1b65f8] hover:underline">
                          {chapter.name}
                        </Link>
                      </TableCell>
                      
                      <TableCell className="text-left w-60">
                        {chapter.portfolios.length > 0 ? <div className="space-y-1">
                            {chapter.portfolios.map(portfolio => <div key={portfolio.id} className="text-sm">
                                {portfolio.name}
                              </div>)}
                          </div> : <span className="text-gray-500">-</span>}
                      </TableCell>
                      
                      <TableCell className="text-left">
                        {chapter.programmes.length > 0 ? <div className="space-y-1">
                            {chapter.programmes.map(programme => <div key={programme.id} className="text-sm">
                                {programme.name}
                              </div>)}
                          </div> : <span className="text-gray-500">-</span>}
                      </TableCell>
                      
                      <TableCell className="text-left">{activeProjects}</TableCell>
                      <TableCell className="text-left">{archivedProjects}</TableCell>
                      <TableCell className="text-left">{chapter.totalUsers}</TableCell>
                      
                      <TableCell className="text-left">
                        {canEdit && (
                          <button onClick={() => handleEditChapter(chapter)} className="p-1 hover:bg-gray-100 rounded" title="Edit Chapter">
                            <Edit className="h-4 w-4 text-gray-600" />
                          </button>
                        )}
                      </TableCell>
                    </TableRow>;
            }) : <TableRow>
                  <TableCell colSpan={7} className="text-center py-10">
                    No chapters found. Click 'Add Chapter' to create one.
                  </TableCell>
                </TableRow>}
            </TableBody>
          </Table>
        </div>
      </div>
      
      <AddChapterModal open={modalOpen} onOpenChange={setModalOpen} onChapterAdded={fetchChapters} />

      <EditChapterModal open={editModalOpen} onOpenChange={setEditModalOpen} onChapterUpdated={fetchChapters} chapter={selectedChapter} />
    </div>;
};
export default ChaptersTab;