// @ts-nocheck
import React, { useState, useEffect, useMemo } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { BookmarkTabs as Tabs, BookmarkTabsContent as TabsContent, BookmarkTabsList as TabsList, BookmarkTabsTrigger as TabsTrigger } from "@/components/ui/tabs-like-bookmark";

import { supabase } from "@/integrations/supabase/client";
import SurveyLinkModal from "@/components/CreateSurvey/SurveyLinkModal";
import SurveyResultsView from "@/components/Survey/SurveyResultsView";
import { useToast } from "@/hooks/use-toast";
import SurveysHeader from "@/components/Survey/SurveysHeader";
import SurveysTable from "@/components/Survey/SurveysTable";
import BackButton from "@/components/ui/BackButton";
import { useAuth } from "@/contexts/AuthContext";
interface Survey {
  id: string;
  project_id: string;
  project_name: string;
  chapter_id: string;
  chapter_name: string;
  portfolio_id?: string;
  portfolio_name?: string;
  start_date: string;
  end_date: string;
  testing_type: string;
  remarks?: string;
  response_count?: number;
  created_at?: string;
  project_type?: string;
}
const Surveys = () => {
  const [ongoingSurveys, setOngoingSurveys] = useState<Survey[]>([]);
  const [pastSurveys, setPastSurveys] = useState<Survey[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedSurvey, setSelectedSurvey] = useState<Survey | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [viewingResults, setViewingResults] = useState(false);
  const [itemsPerPage, setItemsPerPage] = useState(15);
  const [currentPage, setCurrentPage] = useState(1);
  const [activeTab, setActiveTab] = useState("ongoing");
  const [sortField, setSortField] = useState<'testing_type' | 'start_date' | 'end_date' | null>(null);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [userProjects, setUserProjects] = useState<string[]>([]);
  const {
    toast
  } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const { isUXSC, isSuperAdmin, supabaseUser } = useAuth();
  const isRegularOrDsta = !isUXSC && !isSuperAdmin;

  // Fetch user's tagged projects from both onboarding_project and project_team_members
  useEffect(() => {
    const fetchUserProjects = async () => {
      if (!isRegularOrDsta || !supabaseUser?.id) return;
      const { data: profile } = await supabase
        .from('profiles')
        .select('onboarding_project, work_email, email, display_name')
        .eq('id', supabaseUser.id)
        .maybeSingle();

      const onboardingIds: string[] = profile?.onboarding_project || [];

      const userEmail = profile?.work_email || profile?.email || supabaseUser.email;
      const displayName = profile?.display_name;
      let teamProjectIds: string[] = [];

      if (userEmail || displayName) {
        const orFilters: string[] = [];
        if (userEmail) orFilters.push(`email_address.eq.${userEmail}`);
        if (displayName) orFilters.push(`name.eq.${displayName}`);

        const { data: nominalData } = await supabase
          .from('nominal_roll')
          .select('id')
          .or(orFilters.join(','))
          .eq('is_archived', false);

        if (nominalData && nominalData.length > 0) {
          const memberIds = nominalData.map(n => n.id);
          const { data: teamData } = await supabase
            .from('project_team_members')
            .select('project_id')
            .in('team_member_id', memberIds);

          teamProjectIds = (teamData || []).map(t => t.project_id);
        }
      }

      const merged = [...new Set([...onboardingIds, ...teamProjectIds])];
      setUserProjects(merged);
    };
    fetchUserProjects();
  }, [isRegularOrDsta, supabaseUser?.id]);
  const handleBackNavigation = () => {
    // Check if user came from recent tests section - always go to home
    if (location.state?.from === 'recent-tests') {
      navigate('/');
    } else {
      // Default browser back navigation for all other cases
      navigate(-1);
    }
  };
  
  const handleBackToSurveys = () => {
    setViewingResults(false);
    setSelectedSurvey(null);
  };
  useEffect(() => {
    fetchSurveys();
    const state = location.state as {
      viewResults?: boolean;
      surveyId?: string;
    } | null;
    if (state?.viewResults && state?.surveyId) {
      const loadSpecificSurvey = async () => {
        try {
          const {
            data,
            error
          } = await supabase.from('surveys').select('*, created_at').eq('id', state.surveyId).single();
          if (error) throw error;
          if (data) {
            // Fetch portfolio information from projects table
            const {
              data: projectData
            } = await supabase.from('projects').select(`
                portfolio_id,
                portfolios(
                  id,
                  name
                )
              `).eq('id', data.project_id).single();
            const surveyWithPortfolio = {
              ...data,
              portfolio_id: projectData?.portfolio_id || null,
              portfolio_name: projectData?.portfolios?.name || null
            };
            setSelectedSurvey(surveyWithPortfolio);
            setViewingResults(true);
          }
        } catch (error) {
          console.error("Error fetching specific survey:", error);
          toast({
            title: 'Error',
            description: 'Failed to load survey details.',
            variant: 'destructive'
          });
        }
      };
      loadSpecificSurvey();
      window.history.replaceState({}, document.title);
    }
  }, [location, userProjects]);
  const fetchSurveys = async () => {
    setIsLoading(true);
    try {
      const now = new Date().toISOString();

      // Fetch ongoing surveys
      const {
        data: ongoing,
        error: ongoingError
      } = await supabase.from('surveys').select('*, created_at').gt('end_date', now).order('start_date', {
        ascending: false
      });
      if (ongoingError) {
        console.error('Error fetching ongoing surveys:', ongoingError);
      }

      // Fetch past surveys
      const {
        data: past,
        error: pastError
      } = await supabase.from('surveys').select('*, created_at').lte('end_date', now).order('end_date', {
        ascending: false
      });
      if (pastError) {
        console.error('Error fetching past surveys:', pastError);
      }
      const allSurveys = [...(ongoing || []), ...(past || [])].filter(
        s => !s.chapter_name?.toLowerCase().includes('benchmark') && !s.chapter_id?.toLowerCase().includes('benchmark')
      );

      // Add response counts and portfolio information
      const surveysWithCounts = await Promise.all(allSurveys.map(async survey => {
        try {
          // Get response count
          const {
            count,
            error
          } = await supabase.from('survey_responses').select('*', {
            count: 'exact',
            head: true
          }).eq('survey_id', survey.id);

          // Get portfolio information and project type from projects table
          const {
            data: projectData
          } = await supabase.from('projects').select(`
                portfolio_id,
                project_type,
                portfolios(
                  id,
                  name
                )
              `).eq('id', survey.project_id).single();
          return {
            ...survey,
            response_count: error ? 0 : count || 0,
            portfolio_id: projectData?.portfolio_id || null,
            portfolio_name: projectData?.portfolios?.name || null,
            project_type: projectData?.project_type || null
          };
        } catch (error) {
          console.error('Error fetching additional data for survey:', survey.id, error);
          return {
            ...survey,
            response_count: 0,
            portfolio_id: null,
            portfolio_name: null,
            project_type: null
          };
        }
      }));
      // For regular/DSTA users, filter to only their tagged projects
      const filterByUserProjects = (surveys: Survey[]) => {
        if (isRegularOrDsta && userProjects.length > 0) {
          return surveys.filter(s => userProjects.includes(s.project_id));
        }
        return surveys;
      };
      setOngoingSurveys(filterByUserProjects(surveysWithCounts.filter(s => new Date(s.end_date) > new Date())));
      setPastSurveys(filterByUserProjects(surveysWithCounts.filter(s => new Date(s.end_date) <= new Date())));
    } catch (error) {
      console.error('Error fetching surveys:', error);
      toast({
        title: 'Error',
        description: 'Failed to load surveys. Please try again.',
        variant: 'destructive'
      });
    } finally {
      setIsLoading(false);
    }
  };
  const handleViewSurvey = (survey: Survey) => {
    setSelectedSurvey(survey);
    setModalOpen(true);
  };
  const getSurveyLink = (surveyId: string) => {
    return `${window.location.origin}/survey?id=${surveyId}&type=${selectedSurvey?.testing_type}&name=${encodeURIComponent(selectedSurvey?.project_name || '')}`;
  };
  const closeModal = () => {
    setModalOpen(false);
  };
  const handleViewResults = (survey: Survey) => {
    setSelectedSurvey(survey);
    setViewingResults(true);
  };

  // Handle sorting
  const handleSort = (field: 'testing_type' | 'start_date' | 'end_date') => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
    setCurrentPage(1); // Reset to first page when sorting
  };

  // Apply sorting before pagination
  const sortSurveys = (surveys: Survey[]) => {
    if (!sortField) return surveys;
    return [...surveys].sort((a, b) => {
      if (sortField === 'testing_type') {
        const comparison = a.testing_type.localeCompare(b.testing_type);
        return sortOrder === 'asc' ? comparison : -comparison;
      }
      const dateA = new Date(a[sortField]);
      const dateB = new Date(b[sortField]);
      const comparison = dateA.getTime() - dateB.getTime();
      return sortOrder === 'asc' ? comparison : -comparison;
    });
  };

  // Apply sorting to surveys before pagination
  const sortedOngoingSurveys = sortSurveys(ongoingSurveys);
  const sortedPastSurveys = sortSurveys(pastSurveys);

  // Calculate pagination for ongoing surveys
  const ongoingTotalPages = Math.max(1, Math.ceil(sortedOngoingSurveys.length / itemsPerPage));
  const ongoingPaginatedSurveys = sortedOngoingSurveys.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  // Calculate pagination for past surveys
  const pastTotalPages = Math.max(1, Math.ceil(sortedPastSurveys.length / itemsPerPage));
  const pastPaginatedSurveys = sortedPastSurveys.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  // Reset to page 1 when changing tabs or items per page
  const handleTabChange = (value: string) => {
    setActiveTab(value);
    setCurrentPage(1);
  };
  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  };
  const handleItemsPerPageChange = (value: number) => {
    setItemsPerPage(value);
    setCurrentPage(1);
  };
  if (viewingResults && selectedSurvey) {
    return <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div className="mb-6">
          <div className="flex items-center gap-4 mb-4">
            <BackButton onClick={handleBackNavigation} />

          </div>
        </div>
        
        <SurveyResultsView surveyId={selectedSurvey.id} testingType={selectedSurvey.testing_type as any} />
      </div>;
  }
  return <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex-grow">
      <SurveysHeader title="Survey Management" description="Manage and view your ongoing and past surveys" />

      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full bg-transparent">
        <TabsList className="mb-0 justify-start">
          <TabsTrigger value="ongoing">Ongoing Sessions</TabsTrigger>
          <TabsTrigger value="past">Past Sessions</TabsTrigger>
        </TabsList>
        
        {/* White div to close the gap */}
        <div className="h-px bg-white"></div>
        
        <TabsContent value="ongoing" className="px-4 pb-4 py-[16px]">
          <div className="w-full rounded-xl">
            <SurveysTable surveys={ongoingPaginatedSurveys} isLoading={isLoading} isPastSurveys={false} onViewSurvey={handleViewSurvey} onViewResults={handleViewResults} onSurveyUpdated={fetchSurveys} currentPage={currentPage} totalPages={ongoingTotalPages} onPageChange={handlePageChange} itemsPerPage={itemsPerPage} onItemsPerPageChange={handleItemsPerPageChange} totalItems={sortedOngoingSurveys.length} sortField={sortField} sortOrder={sortOrder} onSort={handleSort} />
          </div>
        </TabsContent>
        
        <TabsContent value="past" className="px-4 pb-4 py-[16px]">
          <div className="w-full">
            <SurveysTable surveys={pastPaginatedSurveys} isLoading={isLoading} isPastSurveys={true} onViewSurvey={handleViewSurvey} onViewResults={handleViewResults} onSurveyUpdated={fetchSurveys} currentPage={currentPage} totalPages={pastTotalPages} onPageChange={handlePageChange} itemsPerPage={itemsPerPage} onItemsPerPageChange={handleItemsPerPageChange} totalItems={sortedPastSurveys.length} sortField={sortField} sortOrder={sortOrder} onSort={handleSort} />
          </div>
        </TabsContent>
      </Tabs>

      {selectedSurvey && <SurveyLinkModal isOpen={modalOpen} onClose={closeModal} projectName={selectedSurvey.project_name} surveyLink={getSurveyLink(selectedSurvey.id)} testingType={selectedSurvey.testing_type as any} surveyId={selectedSurvey.id} />}
    </div>;
};
export default Surveys;