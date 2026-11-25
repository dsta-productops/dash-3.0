// @ts-nocheck
import React, { useState, useEffect } from "react";
import { getMemberDisplayName } from "@/lib/utils/roleLabel";
import { v4 as uuidv4 } from "uuid";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChevronDown, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const CC_EXPERIENCE_CHAPTER_ID = "Command Centre Experience";

interface Chapter {
  id: string;
  name: string;
}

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

interface TeamMember {
  id: string;
  name: string;
  role: string;
  chapter: string;
  staff_type?: string;
  appointment?: string;
}

interface AddProjectModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onProjectAdded: () => void;
  chapters?: Chapter[];
}

const getSupportModalityNumber = (modality: string): number => {
  const modalityMap: Record<string, number> = {
    "Strategic (Design Innovation)": 1,
    "High (Dedicated UX Support)": 2,
    "Medium (Design Management)": 3,
    "Low (User Interface QA)": 4,
    "Very Low (Ad-hoc Support)": 5
  };
  return modalityMap[modality] || 0;
};

const isVendorStaff = (member: TeamMember) =>
  member.staff_type === 'dsta_iwf' || member.staff_type === 'dsta_iwf_non_di';

const AddProjectModal: React.FC<AddProjectModalProps> = ({
  open,
  onOpenChange,
  onProjectAdded,
  chapters: providedChapters
}) => {
  const [projectName, setProjectName] = useState("");
  const [selectedChapter, setSelectedChapter] = useState("");
  const [selectedPortfolio, setSelectedPortfolio] = useState("");
  const [selectedProgramme, setSelectedProgramme] = useState("");
  const [selectedTeamMembers, setSelectedTeamMembers] = useState<string[]>([]);
  const [selectedVendorMembers, setSelectedVendorMembers] = useState<string[]>([]);
  const [projectType, setProjectType] = useState<"digital" | "non-digital">("digital");
  const [vendorUxTeamSize, setVendorUxTeamSize] = useState("0");
  const [supportModalities, setSupportModalities] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [portfolios, setPortfolios] = useState<Portfolio[]>([]);
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isVendorDropdownOpen, setIsVendorDropdownOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  const isCCExperience = selectedChapter === CC_EXPERIENCE_CHAPTER_ID;

  // Filter portfolios based on selected chapter
  const filteredPortfolios = portfolios.filter(portfolio => 
    !selectedChapter || portfolio.chapter_id === selectedChapter
  );

  // Filter programmes based on selected portfolio
  const filteredProgrammes = programmes.filter(programme => 
    !selectedPortfolio || selectedPortfolio === "none" || programme.portfolio_id === selectedPortfolio
  );

  // Split members into UX and vendor (always filter out vendor/IWF staff from UX list)
  const uxTeamMembers = teamMembers.filter(m => !isVendorStaff(m));
  const vendorTeamMembers = teamMembers.filter(m => isVendorStaff(m));

  // Filter team members based on search term
  const filteredTeamMembers = uxTeamMembers.filter(member => 
    member.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    member.role.toLowerCase().includes(searchTerm.toLowerCase())
  );

  useEffect(() => {
    const fetchData = async () => {
      if (providedChapters) {
        setChapters(providedChapters);
      } else {
        const { data: chaptersData, error: chaptersError } = await supabase
          .from('chapters')
          .select('*')
          .order('name', { ascending: true });
        
        if (chaptersError) {
          toast.error("Failed to fetch chapters");
          setChapters([]);
        } else {
          setChapters((chaptersData || []).filter((ch: any) => !ch.name.toLowerCase().includes('benchmark')));
        }
      }

      const { data: portfoliosData } = await supabase
        .from('portfolios').select('*').order('name', { ascending: true });
      setPortfolios(portfoliosData || []);

      const { data: programmesData } = await supabase
        .from('programmes').select('*').order('name', { ascending: true });
      setProgrammes(programmesData || []);

      const { data: teamMembersData, error: teamMembersError } = await supabase
        .from('nominal_roll')
        .select('*')
        .eq('is_archived', false)
        .order('name', { ascending: true });
      
      if (teamMembersError) {
        toast.error("Failed to fetch team members");
        setTeamMembers([]);
      } else {
        setTeamMembers(teamMembersData || []);
      }
    };

    if (open) fetchData();
  }, [open, providedChapters]);

  // Reset portfolio and programme when chapter changes
  useEffect(() => {
    setSelectedPortfolio("");
    setSelectedProgramme("");
    // Clear vendor members when switching away from CC
    setSelectedVendorMembers([]);
  }, [selectedChapter]);

  // Reset programme when portfolio changes
  useEffect(() => {
    setSelectedProgramme("");
  }, [selectedPortfolio]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!projectName.trim()) {
      setError("Project name is required");
      return;
    }
    
    if (!selectedChapter) {
      setError("Please select a chapter");
      return;
    }

    if (supportModalities.length === 0) {
      setError("Please select at least one support modality");
      return;
    }
    
    setIsSubmitting(true);
    setError("");

    try {
      const { data: existingProjects, error: checkError } = await supabase
        .from('projects')
        .select('name')
        .eq('name', projectName.trim())
        .limit(1);

      if (checkError) throw new Error(`Failed to check for duplicate project name: ${checkError.message}`);

      if (existingProjects && existingProjects.length > 0) {
        setError(`A project with the name "${projectName.trim()}" already exists.`);
        setIsSubmitting(false);
        return;
      }

      const projectId = uuidv4();

      const projectData: any = {
        id: projectId,
        name: projectName.trim(),
        chapter_id: selectedChapter,
        portfolio_id: selectedPortfolio && selectedPortfolio !== "none" ? selectedPortfolio : null,
        programme_id: selectedProgramme && selectedProgramme !== "none" ? selectedProgramme : null,
        project_type: projectType,
        support_modality: supportModalities
      };

      const { error: projectError } = await supabase
        .from('projects')
        .insert(projectData);

      if (projectError) throw projectError;

      // Handle vendor UX team size
      const finalVendorSize = (() => {
        const v = parseInt(vendorUxTeamSize, 10);
        return isNaN(v) || v < 0 ? 0 : v;
      })();

      const { data: chapterData } = await supabase
        .from('chapters')
        .select('name')
        .eq('id', selectedChapter)
        .single();

      const vendorUxData = {
        project_id: projectId,
        project_name: projectName.trim(),
        chapter_id: selectedChapter,
        chapter_name: chapterData?.name || '',
        vendor_ux_team_size: finalVendorSize
      };

      const { error: vendorError } = await supabase
        .from('vendor_ux_team')
        .insert(vendorUxData);

      if (vendorError) throw new Error(`Failed to insert vendor UX team data: ${vendorError.message}`);

      // Combine UX and IWF team members
      const allSelectedMembers = [...selectedTeamMembers, ...selectedVendorMembers];

      if (allSelectedMembers.length > 0) {
        const teamMemberInserts = allSelectedMembers.map(memberId => ({
          project_id: projectId,
          team_member_id: memberId
        }));

        const { error: teamMemberError } = await supabase
          .from('project_team_members')
          .insert(teamMemberInserts);

        if (teamMemberError) throw teamMemberError;
      }

      toast.success("Project added successfully");
      setProjectName("");
      setSelectedChapter("");
      setSelectedPortfolio("");
      setSelectedProgramme("");
      setSelectedTeamMembers([]);
      setSelectedVendorMembers([]);
      setProjectType("digital");
      setVendorUxTeamSize("0");
      setSupportModalities([]);
      setSearchTerm("");
      onProjectAdded();
      onOpenChange(false);
    } catch (err) {
      console.error("Error adding project:", err);
      setError("Failed to add project. Please try again.");
      toast.error("Failed to add project");
    } finally {
      setIsSubmitting(false);
    }
  };

  const vendorTeamSizeOptions = Array.from({ length: 21 }, (_, i) => i);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px] max-h-[80vh] sm:max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Add New Project</DialogTitle>
        </DialogHeader>
        
        <div className="flex-1 overflow-y-auto pr-2 max-h-[calc(80vh-180px)] sm:max-h-[calc(90vh-180px)]">
          <form id="add-project-form" onSubmit={handleSubmit} className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label htmlFor="chapter">Chapter</Label>
            <Select value={selectedChapter} onValueChange={setSelectedChapter}>
              <SelectTrigger>
                <SelectValue placeholder="Select a chapter" />
              </SelectTrigger>
              <SelectContent>
                {chapters.map(chapter => (
                  <SelectItem key={chapter.id} value={chapter.id}>
                    {chapter.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="portfolio">Portfolio (Optional)</Label>
            <Select value={selectedPortfolio} onValueChange={setSelectedPortfolio}>
              <SelectTrigger>
                <SelectValue placeholder="Select a portfolio" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No Portfolio</SelectItem>
                {filteredPortfolios.map(portfolio => (
                  <SelectItem key={portfolio.id} value={portfolio.id}>
                    {portfolio.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="programme">Programme (Optional)</Label>
            <Select value={selectedProgramme} onValueChange={setSelectedProgramme}>
              <SelectTrigger>
                <SelectValue placeholder="Select a programme" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No Programme</SelectItem>
                {filteredProgrammes.map(programme => (
                  <SelectItem key={programme.id} value={programme.id}>
                    {programme.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="projectName">Project Name <span className="text-red-500">*</span></Label>
            <Input 
              id="projectName" 
              value={projectName} 
              onChange={(e) => {
                setProjectName(e.target.value);
                setError("");
              }} 
              placeholder="Enter project name" 
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="projectType">Project Type</Label>
            <Select value={projectType} onValueChange={(value: "digital" | "non-digital") => setProjectType(value)}>
              <SelectTrigger>
                <SelectValue placeholder="Select project type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="digital">Digital</SelectItem>
                <SelectItem value="non-digital">Non-digital</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="supportModality">Support Modality (Select up to 2) <span className="text-red-500">*</span></Label>
            <div className="space-y-2 border rounded-md p-3">
              {[
                "Strategic (Design Innovation)",
                "High (Dedicated UX Support)",
                "Medium (Design Management)",
                "Low (User Interface QA)",
                "Very Low (Ad-hoc Support)"
              ].map((modality) => (
                <div key={modality} className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id={`modality-${modality}`}
                    checked={supportModalities.includes(modality)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        if (supportModalities.length < 2) {
                          setSupportModalities([...supportModalities, modality]);
                        } else {
                          toast.error("You can only select up to 2 modalities");
                        }
                      } else {
                        setSupportModalities(supportModalities.filter(m => m !== modality));
                      }
                    }}
                    className="h-4 w-4"
                  />
                  <Label htmlFor={`modality-${modality}`} className="text-sm font-normal cursor-pointer">
                    {getSupportModalityNumber(modality)}. {modality}
                  </Label>
                </div>
              ))}
            </div>
          </div>

          {/* Vendor UX Team Size (external vendors / outsourced staff) */}
          <div className="space-y-2">
            <Label htmlFor="vendorUxTeamSize">Vendor UX Team Size</Label>
            <Select value={vendorUxTeamSize} onValueChange={setVendorUxTeamSize}>
              <SelectTrigger>
                <SelectValue placeholder="Select vendor UX team size" />
              </SelectTrigger>
              <SelectContent>
                {vendorTeamSizeOptions.map(size => (
                  <SelectItem key={size} value={size.toString()}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* UX Team Members */}
          <div className="space-y-2">
            <Label htmlFor="uxTeamMembers">UX Team Members</Label>
            <div className="relative">
              <Input
                placeholder="Search team members..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onFocus={() => setIsDropdownOpen(true)}
                className="w-full"
              />
              <Button 
                type="button" 
                variant="ghost" 
                onClick={() => setIsDropdownOpen(!isDropdownOpen)} 
                className="absolute right-0 top-0 h-full px-3"
              >
                <ChevronDown className="h-4 w-4" />
              </Button>
              
              {isDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setIsDropdownOpen(false)} />
                  <div className="absolute bottom-full left-0 right-0 z-[60] mb-1 bg-white border border-gray-200 rounded-md shadow-lg max-h-60 overflow-y-auto">
                    {filteredTeamMembers.length > 0 ? (
                      filteredTeamMembers.map(member => (
                        <div 
                          key={member.id} 
                          className="flex items-center space-x-2 px-3 py-2 hover:bg-gray-50 cursor-pointer" 
                          onClick={() => {
                            if (selectedTeamMembers.includes(member.id)) {
                              setSelectedTeamMembers(prev => prev.filter(id => id !== member.id));
                            } else {
                              setSelectedTeamMembers(prev => [...prev, member.id]);
                            }
                            setError("");
                          }}
                        >
                          <div className="flex items-center justify-center w-4 h-4 border border-gray-300 rounded">
                            {selectedTeamMembers.includes(member.id) && (
                              <span className="text-xs text-green-600">✓</span>
                            )}
                          </div>
                          <span className="text-sm flex-1">
                            {getMemberDisplayName(member.name, member.role, member.staff_type, member.appointment)}
                          </span>
                        </div>
                      ))
                    ) : (
                      <div className="px-3 py-2 text-sm text-gray-500">
                        No team members found
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
            
            {selectedTeamMembers.length > 0 && (
              <div className="text-sm text-gray-600" data-selected-members>
                <p>{selectedTeamMembers.length} team member(s) selected:</p>
                <div className="flex flex-wrap gap-1 mt-1">
                  {selectedTeamMembers.map(memberId => {
                    const member = teamMembers.find(m => m.id === memberId);
                    return member ? (
                      <span 
                        key={memberId} 
                        className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs inline-flex items-center gap-1"
                      >
                        {member.name}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedTeamMembers(prev => prev.filter(id => id !== memberId));
                          }}
                          className="ml-1 hover:bg-blue-200 rounded-full p-0.5 transition-colors"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ) : null;
                  })}
                </div>
              </div>
            )}
          </div>

          {/* IWF UX Team Members (insourced staff) */}
          
            <div className="space-y-2">
              <Label htmlFor="vendorUxTeamMembers">IWF UX Team Members</Label>
              <div className="relative">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => setIsVendorDropdownOpen(!isVendorDropdownOpen)} 
                  className="w-full justify-between h-10 px-3 py-2 bg-background border-gray-200"
                >
                  <span className="text-sm font-normal">
                    {selectedVendorMembers.length > 0 
                      ? `${selectedVendorMembers.length} vendor member(s) selected` 
                      : "Select vendor team members"
                    }
                  </span>
                  <ChevronDown className="h-4 w-4 opacity-50" />
                </Button>
                {isVendorDropdownOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setIsVendorDropdownOpen(false)} />
                    <div className="absolute bottom-full left-0 right-0 z-[60] mb-1 bg-white border border-gray-200 rounded-md shadow-lg max-h-60 overflow-y-auto">
                      {vendorTeamMembers.length > 0 ? (
                        vendorTeamMembers.map(member => (
                          <div 
                            key={member.id} 
                            className="flex items-center space-x-2 px-3 py-2 hover:bg-gray-50 cursor-pointer" 
                            onClick={() => {
                              if (selectedVendorMembers.includes(member.id)) {
                                setSelectedVendorMembers(prev => prev.filter(id => id !== member.id));
                              } else {
                                setSelectedVendorMembers(prev => [...prev, member.id]);
                              }
                              setError("");
                            }}
                          >
                            <div className="flex items-center justify-center w-4 h-4 border border-gray-300 rounded">
                              {selectedVendorMembers.includes(member.id) && (
                                <span className="text-xs text-green-600">✓</span>
                              )}
                            </div>
                            <span className="text-sm flex-1">
                              {getMemberDisplayName(member.name, member.role, member.staff_type, member.appointment)}
                            </span>
                          </div>
                        ))
                      ) : (
                        <div className="px-3 py-2 text-sm text-gray-500">
                          No vendor team members found
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
              {selectedVendorMembers.length > 0 && (
                <div className="text-sm text-gray-600">
                  <p>{selectedVendorMembers.length} vendor member(s) selected:</p>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {selectedVendorMembers.map(memberId => {
                      const member = teamMembers.find(m => m.id === memberId);
                      return member ? (
                        <span key={memberId} className="bg-purple-100 text-purple-800 px-2 py-1 rounded text-xs inline-flex items-center gap-1">
                          {getMemberDisplayName(member.name, member.role, member.staff_type, member.appointment)}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedVendorMembers(prev => prev.filter(id => id !== memberId));
                            }}
                            className="ml-1 hover:bg-purple-200 rounded-full p-0.5 transition-colors"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ) : null;
                    })}
                  </div>
                </div>
              )}
            </div>
          
          
          {error && <p className="text-sm text-red-500">{error}</p>}
          </form>
        </div>
        
        <DialogFooter className="pt-4 mt-auto">
          <Button 
            variant="outline" 
            onClick={() => onOpenChange(false)} 
            type="button" 
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button form="add-project-form" type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Adding..." : "Add Project"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default AddProjectModal;
