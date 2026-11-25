// @ts-nocheck
import * as React from "react";
import OverallStatsSection from "@/components/Home/OverallStatsSection";
import RecentTestingSection from "@/components/Home/RecentTestingSection";
import ChaptersSection from "@/components/Home/ChaptersSection";
import HomePulseCheck from "@/components/Home/HomePulseCheck";
import HeroSection from "@/components/Home/HeroSection";
import ProjectWatchlist from "@/components/Home/ProjectWatchlist";
import heroIllustration from "@/assets/hero-illustration.png";
import heroIllustrationUxsc from "@/assets/hero-illustration-uxsc.png";
import heroIllustrationSuperadmin from "@/assets/hero-illustration-superadmin.png";
import heroIllustrationDstaStaff from "@/assets/hero-illustration-dsta-staff.png";
import { fiscalYears } from "@/lib/data";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TooltipProvider } from "@/components/ui/tooltip";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import GuidedTour from "@/components/GuidedTour/GuidedTour";
import { useTourStatus } from "@/components/GuidedTour/useTourStatus";

const { useState, useEffect, useRef } = React;

interface Chapter {
  id: string;
  name: string;
}

const Home = () => {
  const getCurrentFiscalYear = () => {
    const currentDate = new Date();
    const currentYear = currentDate.getFullYear();
    const currentMonth = currentDate.getMonth();
    const fiscalYearEnd = currentMonth < 3 ? currentYear : currentYear + 1;
    const fiscalYearId = `fy${fiscalYearEnd}`;
    const foundFY = fiscalYears.find((fy) => fy.id === fiscalYearId);
    return foundFY?.id || fiscalYears[0]?.id || '';
  };

  const [selectedYearId, setSelectedYearId] = useState(getCurrentFiscalYear());
  const [selectedQuarterId, setSelectedQuarterId] = useState<string | null>(null);
  const [selectedChapterId, setSelectedChapterId] = useState<string>('all');
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const { isUXSC, isSuperAdmin, isMC, activeRole, supabaseUser } = useAuth();
  const isDstaStaff = activeRole === 'user_non_di' || activeRole === 'dsta_user';
  const isVendor = activeRole === 'user_vendor';
  const heroRef = useRef<HTMLDivElement>(null);
  const { shouldShowTour, completeTour } = useTourStatus();

  useEffect(() => {
    const fetchChapters = async () => {
      try {
        const {
          data: portfolios,
          error
        } = await supabase.from('portfolios').select(`
            chapter_id,
            chapters!inner(name)
          `);
        if (error) {
          console.error('Error fetching chapters:', error);
          return;
        }
        if (portfolios) {
          const uniqueChapters = portfolios.reduce((acc: Chapter[], portfolio) => {
            const existingChapter = acc.find((ch) => ch.id === portfolio.chapter_id);
            if (!existingChapter) {
              acc.push({
                id: portfolio.chapter_id,
                name: portfolio.chapters.name
              });
            }
            return acc;
          }, []);
          setChapters(uniqueChapters);
        }
      } catch (error) {
        console.error('Error fetching chapters:', error);
      }
    };
    fetchChapters();
  }, []);

  return (
    <TooltipProvider>
        <div className="min-h-screen w-full animate-fade-in rounded-3xl shadow-none mx-0 my-0">
        <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-8 rounded-full">
        <div className="relative" ref={heroRef}>
          <HeroSection />

          {/* Illustration - aligned to hero section, responsive width */}
          <div className="hidden lg:block absolute -right-4 -top-[25px] z-10 pointer-events-none" style={{ width: 'clamp(200px, 25vw, 474px)', marginRight: '15px' }}>
            <img
              src={isSuperAdmin ? heroIllustrationSuperadmin : isUXSC ? heroIllustrationUxsc : (isDstaStaff || isVendor) ? heroIllustrationDstaStaff : heroIllustration}
              alt="Dashboard illustration"
              className="w-full h-auto object-contain drop-shadow-sm origin-top scale-90" />
          </div>
        </div>

          {/* Overall Statistics + Recent Test Sessions side by side */}
          <div className="flex flex-col lg:flex-row lg:items-stretch gap-4 mb-4 mt-4">
            <div data-tour="overall-stats" className={`w-full lg:w-2/5 rounded-xl p-5 ${isSuperAdmin ? 'bg-[#FFECDD]' : isUXSC ? 'bg-[#F9ECFE]' : (isDstaStaff || isVendor) ? 'bg-[#E2FDE3]' : 'bg-[#dcebfe]'}`}>
              
              <OverallStatsSection
                  selectedYearId={selectedYearId}
                  setSelectedYearId={setSelectedYearId}
                  selectedQuarterId={selectedQuarterId}
                  setSelectedQuarterId={setSelectedQuarterId} />
            </div>
            <div data-tour="recent-testing" className={`w-full lg:w-3/5 rounded-xl p-5 ${isSuperAdmin ? 'bg-[#FFECDD]' : isUXSC ? 'bg-[#F9ECFE]' : (isDstaStaff || isVendor) ? 'bg-[#E2FDE3]' : 'bg-[#dcebfe]'}`}>
              <RecentTestingSection />
            </div>
          </div>

        {/* Project Watchlist - MC and UXSC users (real signed-in only, per-user) */}
        {(isMC || isUXSC) && supabaseUser && <ProjectWatchlist />}

        {/* Pulse Check Section - for regular and dsta_staff users */}
        {!isUXSC && !isSuperAdmin && !isVendor && <HomePulseCheck />}

        {/* Portfolios Section with Chapter Filter - hidden for regular and dsta_staff users */}
        {(isUXSC || isSuperAdmin) && (
        <section className="mb-8 bg-white rounded-xl p-5">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-neutral-900 text-left">Portfolios</h2>
            <div className="w-48">
              <Select value={selectedChapterId} onValueChange={setSelectedChapterId}>
                <SelectTrigger className="w-full border border-gray-300 rounded px-4 py-2">
                  <SelectValue placeholder="Filter by chapter" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Chapters</SelectItem>
                  {[...chapters]
                    .filter(ch => !ch.name.toLowerCase().includes('benchmark'))
                    .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()))
                    .map((chapter) =>
                    <SelectItem key={chapter.id} value={chapter.id}>
                      {chapter.name}
                    </SelectItem>
                    )}
                </SelectContent>
              </Select>
            </div>
          </div>
          <ChaptersSection selectedChapterId={selectedChapterId} selectedYearId={selectedYearId} selectedQuarterId={selectedQuarterId} />
        </section>
        )}
        </div>
      </div>
      {shouldShowTour && <GuidedTour onComplete={completeTour} />}
    </TooltipProvider>);

};

export default Home;