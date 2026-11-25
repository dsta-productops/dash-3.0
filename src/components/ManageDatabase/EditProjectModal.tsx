// @ts-nocheck
import React, { useState, useEffect } from "react";
import { getMemberDisplayName } from "@/lib/utils/roleLabel";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChevronDown, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";

const CC_EXPERIENCE_CHAPTER_ID = "Command Centre Experience";

interface TeamMember {
  id: string;
  name: string;
  role: string;
  chapter: string;
  staff_type?: string;
  appointment?: string;
}

interface Project {
  id: string;
  name: string;
  chapter_id: string;
  project_type?: 'digital' | 'non-digital';
  is_archived?: boolean;
  project_status?: 'active' | 'on_hold' | 'archived';
  vendor_ux_team_size?: number;
  portfolio_id?: string;
  programme_id?: string;
  support_modality?: string[];
}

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

interface EditProjectModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onProjectUpdated: () => void;
  project: Project | null;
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

const EditProjectModal: React.FC<EditProjectModalProps> = ({
  open,
  onOpenChange,
  onProjectUpdated,
  project,
  chapters = []
}) => {
  const { isUXSC } = useAuth();
  const [formData, setFormData] = useState({
    projectName: "",
    projectStatus: "active" as "active" | "on_hold" | "archived",
    vendorUxTeamSize: "0",
    chapterId: "",
    portfolioId: "",
    programmeId: "",
    supportModalities: [] as string[]
  });
  const [selectedTeamMembers, setSelectedTeamMembers] = useState<string[]>([]);
  const [selectedVendorMembers, setSelectedVendorMembers] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isVendorDropdownOpen, setIsVendorDropdownOpen] = useState(false);
  const [allChapters, setAllChapters] = useState<Chapter[]>([]);
  const [portfolios, setPortfolios] = useState<Portfolio[]>([]);
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [filteredPortfolios, setFilteredPortfolios] = useState<Portfolio[]>([]);
  const [filteredProgrammes, setFilteredProgrammes] = useState<Programme[]>([]);
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  const isCCExperience = formData.chapterId === CC_EXPERIENCE_CHAPTER_ID;

  // Split team members into UX and vendor lists (always filter out IWF staff from UX list)
  const uxTeamMembers = teamMembers.filter(m => !isVendorStaff(m));
  const vendorTeamMembers = teamMembers.filter(m => isVendorStaff(m));

  // Initialize form data when project changes or modal opens
  useEffect(() => {
    if (project && open) {
      const newFormData = {
        projectName: project.name || "",
        projectStatus: (project.project_status || (project.is_archived ? "archived" : "active")) as "active" | "on_hold" | "archived",
        vendorUxTeamSize: "0",
        chapterId: project.chapter_id || "",
        portfolioId: project.portfolio_id || "",
        programmeId: project.programme_id || "",
        supportModalities: project.support_modality || []
      };
      
      setFormData(newFormData);
      setError("");
    }
  }, [project, open]);

  // Reset form state when modal closes
  useEffect(() => {
    if (!open) {
      setSelectedTeamMembers([]);
      setSelectedVendorMembers([]);
      setIsDropdownOpen(false);
      setIsVendorDropdownOpen(false);
      setError("");
      setIsInitialLoad(true);
    }
  }, [open]);

  // Fetch supporting data
  useEffect(() => {
    if (!open) return;

    const fetchData = async () => {
      // Fetch chapters
      const { data: chaptersData, error: chaptersError } = await supabase
        .from('chapters')
        .select('*')
        .order('name', { ascending: true });
      
      if (chaptersError) {
        toast.error("Failed to fetch chapters");
        setAllChapters([]);
      } else {
        setAllChapters(chaptersData || []);
      }

      // Fetch portfolios
      const { data: portfoliosData, error: portfoliosError } = await supabase
        .from('portfolios')
        .select('*')
        .order('name', { ascending: true });
      
      if (!portfoliosError) setPortfolios(portfoliosData || []);

      // Fetch programmes
      const { data: programmesData, error: programmesError } = await supabase
        .from('programmes')
        .select('*')
        .order('name', { ascending: true });
      
      if (!programmesError) setProgrammes(programmesData || []);
      
      // Fetch team members (exclude archived)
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

      // Fetch current team members for the project
      if (project) {
        const { data: currentTeamMembers, error: teamError } = await supabase
          .from('project_team_members')
          .select('team_member_id, nominal_roll!inner(is_archived, staff_type)')
          .eq('project_id', project.id)
          .eq('nominal_roll.is_archived', false);
        
        if (!teamError && currentTeamMembers) {
          const allMembers = teamMembersData || [];
          const uxIds: string[] = [];
          const vendorIds: string[] = [];
          
          currentTeamMembers.forEach(ptm => {
            const staffType = ptm.nominal_roll?.staff_type;
            if (staffType === 'dsta_iwf' || staffType === 'dsta_iwf_non_di') {
              vendorIds.push(ptm.team_member_id);
            } else {
              uxIds.push(ptm.team_member_id);
            }
          });
          
          setSelectedTeamMembers(uxIds);
          setSelectedVendorMembers(vendorIds);
        }

        // Fetch vendor UX team size (for non-CC projects)
        const { data: vendorData, error: vendorError } = await supabase
          .from('vendor_ux_team')
          .select('vendor_ux_team_size')
          .eq('project_id', project.id)
          .maybeSingle();

        if (!vendorError && vendorData) {
          setFormData(prev => ({
            ...prev,
            vendorUxTeamSize: (vendorData.vendor_ux_team_size || 0).toString()
          }));
        }

        // Fetch project's current portfolio and programme
        const { data: projectData, error: projectDataError } = await supabase
          .from('projects')
          .select('portfolio_id, programme_id')
          .eq('id', project.id)
          .maybeSingle();

        if (!projectDataError && projectData) {
          setFormData(prev => ({
            ...prev,
            portfolioId: projectData.portfolio_id || "",
            programmeId: projectData.programme_id || ""
          }));
        }
      }

      setIsInitialLoad(false);
    };

    fetchData();
  }, [open, project]);

  // Effect to filter portfolios based on selected chapter
  useEffect(() => {
    if (formData.chapterId) {
      const filtered = portfolios.filter(p => p.chapter_id === formData.chapterId);
      setFilteredPortfolios(filtered);
      
      if (!isInitialLoad) {
        const currentPortfolio = portfolios.find(p => p.id === formData.portfolioId);
        if (currentPortfolio && currentPortfolio.chapter_id !== formData.chapterId) {
          setFormData(prev => ({ ...prev, portfolioId: "", programmeId: "" }));
        }
      }
    } else {
      setFilteredPortfolios([]);
      if (!isInitialLoad) {
        setFormData(prev => ({ ...prev, portfolioId: "", programmeId: "" }));
      }
    }
  }, [formData.chapterId, portfolios, isInitialLoad]);

  // Effect to filter programmes based on selected portfolio
  useEffect(() => {
    if (formData.portfolioId) {
      const filtered = programmes.filter(p => p.portfolio_id === formData.portfolioId);
      setFilteredProgrammes(filtered);
      
      if (!isInitialLoad) {
        const currentProgramme = programmes.find(p => p.id === formData.programmeId);
        if (currentProgramme && currentProgramme.portfolio_id !== formData.portfolioId) {
          setFormData(prev => ({ ...prev, programmeId: "" }));
        }
      }
    } else {
      setFilteredProgrammes([]);
      if (!isInitialLoad) {
        setFormData(prev => ({ ...prev, programmeId: "" }));
      }
    }
  }, [formData.portfolioId, programmes, isInitialLoad]);

  const handleFormChange = (field: string, value: string | number) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
    setError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project) return;

    if (!formData.projectName.trim()) {
      setError("Project name is required");
      return;
    }

    if (!formData.chapterId) {
      setError("Chapter is required");
      return;
    }

    if (!formData.portfolioId) {
      setError("Portfolio is required");
      return;
    }

    if (!formData.programmeId) {
      setError("Programme is required");
      return;
    }

    if (formData.supportModalities.length === 0) {
      setError("Please select at least one support modality");
      return;
    }

    setIsSubmitting(true);
    setError("");

    try {
      const updateData: any = {
        name: formData.projectName.trim(),
        is_archived: formData.projectStatus === "archived",
        project_status: formData.projectStatus,
        portfolio_id: formData.portfolioId || null,
        programme_id: formData.programmeId === "na" ? null : (formData.programmeId || null),
        support_modality: formData.supportModalities
      };

      if (formData.chapterId) {
        updateData.chapter_id = formData.chapterId;
      }

      // Update project
      const { error: projectError } = await supabase
        .from('projects')
        .update(updateData)
        .eq('id', project.id)
        .select();

      if (projectError) throw new Error(`Failed to update project: ${projectError.message}`);

      // Handle vendor UX team size
      const finalVendorSize = (() => {
        const v = parseInt(formData.vendorUxTeamSize, 10);
        return isNaN(v) || v < 0 ? 0 : v;
      })();

      const vendorUxData = {
        project_id: project.id,
        project_name: formData.projectName.trim(),
        chapter_id: formData.chapterId || project.chapter_id,
        vendor_ux_team_size: finalVendorSize
      };

      const { error: vendorError } = await supabase
        .from('vendor_ux_team')
        .upsert(vendorUxData, { onConflict: 'project_id' });

      if (vendorError) throw new Error(`Failed to update vendor UX team size: ${vendorError.message}`);

      // Delete existing team member associations
      const { error: deleteError } = await supabase
        .from('project_team_members')
        .delete()
        .eq('project_id', project.id);

      if (deleteError) throw new Error(`Failed to update team members: ${deleteError.message}`);

      // Combine UX and IWF team members
      const allSelectedMembers = [...selectedTeamMembers, ...selectedVendorMembers];

      if (allSelectedMembers.length > 0) {
        const teamMemberInserts = allSelectedMembers.map(memberId => ({
          project_id: project.id,
          team_member_id: memberId
        }));

        const { error: teamMemberError } = await supabase
          .from('project_team_members')
          .insert(teamMemberInserts);

        if (teamMemberError) throw new Error(`Failed to update team members: ${teamMemberError.message}`);
      }

      toast.success("Project updated successfully");
      onProjectUpdated();
      onOpenChange(false);
      setSelectedTeamMembers([]);
      setSelectedVendorMembers([]);
      setIsDropdownOpen(false);
      setIsVendorDropdownOpen(false);
      setError("");
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to update project. Please try again.";
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Generate vendor UX team size options (0-20) for non-CC projects
  const vendorTeamSizeOptions = Array.from({ length: 21 }, (_, i) => i);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px] max-h-[80vh] sm:max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Edit Project</DialogTitle>
        </DialogHeader>
        
        <div className="flex-1 overflow-y-auto px-4 max-h-[calc(80vh-180px)] sm:max-h-[calc(90vh-180px)]">
          <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label htmlFor="projectName">Project Name <span className="text-red-500">*</span></Label>
            <Input 
              id="projectName" 
              value={formData.projectName} 
              onChange={(e) => handleFormChange('projectName', e.target.value)}
              placeholder="Enter project name" 
            />
          </div>

          {isUXSC && (
            <div className="space-y-2">
              <Label htmlFor="projectStatus">Project Status <span className="text-red-500">*</span></Label>
              <Select 
                value={formData.projectStatus} 
                onValueChange={(value: "active" | "on_hold" | "archived") => handleFormChange('projectStatus', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select project status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="on_hold">On Hold</SelectItem>
                  <SelectItem value="archived">Archived</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="chapter">Chapter <span className="text-red-500">*</span></Label>
            <Select 
              value={formData.chapterId} 
              onValueChange={(value) => handleFormChange('chapterId', value)}
              disabled={isInitialLoad}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select chapter" />
              </SelectTrigger>
              <SelectContent>
                {allChapters.map(chapter => (
                  <SelectItem key={chapter.id} value={chapter.id}>
                    {chapter.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="portfolio">Portfolio <span className="text-red-500">*</span></Label>
            <Select 
              value={formData.portfolioId} 
              onValueChange={(value) => handleFormChange('portfolioId', value)}
              disabled={isInitialLoad || !formData.chapterId}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select portfolio" />
              </SelectTrigger>
              <SelectContent>
                {filteredPortfolios.map(portfolio => (
                  <SelectItem key={portfolio.id} value={portfolio.id}>
                    {portfolio.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="programme">Programme <span className="text-red-500">*</span></Label>
            <Select 
              value={formData.programmeId} 
              onValueChange={(value) => handleFormChange('programmeId', value)}
              disabled={isInitialLoad || !formData.portfolioId}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select programme" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="na">N.A.</SelectItem>
                {filteredProgrammes.map(programme => (
                  <SelectItem key={programme.id} value={programme.id}>
                    {programme.name}
                  </SelectItem>
                ))}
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
                    id={`edit-modality-${modality}`}
                    checked={formData.supportModalities.includes(modality)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        if (formData.supportModalities.length < 2) {
                          handleFormChange('supportModalities', [...formData.supportModalities, modality]);
                        } else {
                          toast.error("You can only select up to 2 modalities");
                        }
                      } else {
                        handleFormChange('supportModalities', formData.supportModalities.filter(m => m !== modality));
                      }
                    }}
                    className="h-4 w-4"
                  />
                  <Label htmlFor={`edit-modality-${modality}`} className="text-sm font-normal cursor-pointer">
                    {getSupportModalityNumber(modality)}. {modality}
                  </Label>
                </div>
              ))}
            </div>
          </div>

          {/* Vendor UX Team Size (external vendors / outsourced staff) */}
          
            <div className="space-y-2">
              <Label htmlFor="vendorUxTeamSize">Vendor UX Team Size</Label>
              <Select 
                value={formData.vendorUxTeamSize} 
                onValueChange={(value) => handleFormChange('vendorUxTeamSize', value)}
              >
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
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => setIsDropdownOpen(!isDropdownOpen)} 
                className="w-full justify-between h-10 px-3 py-2 bg-background border-gray-200"
              >
                <span className="text-sm font-normal">
                  {selectedTeamMembers.length > 0 
                    ? `${selectedTeamMembers.length} team member(s) selected` 
                    : "Select team members"
                  }
                </span>
                <ChevronDown className="h-4 w-4 opacity-50" />
              </Button>
              {isDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setIsDropdownOpen(false)} />
                  <div className="absolute bottom-full left-0 right-0 z-50 mb-1 bg-white border border-gray-200 rounded-md shadow-lg max-h-60 overflow-y-auto">
                    {uxTeamMembers.map(member => (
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
                    ))}
                  </div>
                </>
              )}
            </div>
            {selectedTeamMembers.length > 0 && (
              <div className="text-sm text-gray-600">
                <p>{selectedTeamMembers.length} team member(s) selected:</p>
                <div className="flex flex-wrap gap-1 mt-1">
                  {selectedTeamMembers.map(memberId => {
                    const member = teamMembers.find(m => m.id === memberId);
                    return member ? (
                      <span key={memberId} className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs inline-flex items-center gap-1">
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
                    <div className="absolute bottom-full left-0 right-0 z-50 mb-1 bg-white border border-gray-200 rounded-md shadow-lg max-h-60 overflow-y-auto">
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
          
          <DialogFooter className="pt-4">
            <Button 
              variant="outline" 
              onClick={() => onOpenChange(false)} 
              type="button" 
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || !formData.chapterId || !formData.portfolioId || !formData.programmeId}>
              {isSubmitting ? "Updating..." : "Update Project"}
            </Button>
          </DialogFooter>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default EditProjectModal;
