// @ts-nocheck
import React, { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Plus, Edit3, Trash2, Check, X } from "lucide-react";
import { v4 as uuidv4 } from "uuid";
interface Portfolio {
  id: string;
  name: string;
}
interface Programme {
  id: string;
  name: string;
  portfolio_id: string;
}
interface Chapter {
  id: string;
  name: string;
  portfolios: Portfolio[];
  programmes: Programme[];
}
interface EditChapterModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChapterUpdated: () => void;
  chapter: Chapter | null;
}
interface EditablePortfolio extends Portfolio {
  isEditing?: boolean;
  isNew?: boolean;
  originalName?: string;
  programmes: EditableProgramme[];
}
interface EditableProgramme extends Programme {
  isEditing?: boolean;
  isNew?: boolean;
  originalName?: string;
}
const EditChapterModal: React.FC<EditChapterModalProps> = ({
  open,
  onOpenChange,
  onChapterUpdated,
  chapter
}) => {
  const [chapterName, setChapterName] = useState("");
  const [portfolios, setPortfolios] = useState<EditablePortfolio[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (chapter) {
      setChapterName(chapter.name);

      // Group programmes under their portfolios
      const portfoliosWithProgrammes = chapter.portfolios.map(portfolio => ({
        ...portfolio,
        programmes: chapter.programmes.filter(programme => programme.portfolio_id === portfolio.id)
      }));
      setPortfolios(portfoliosWithProgrammes);
    }
  }, [chapter]);
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chapter) return;

    // Validation
    if (!chapterName.trim()) {
      setError("Chapter name is required");
      return;
    }
    setIsSubmitting(true);
    setError("");
    try {
      // Update chapter name
      const {
        error: chapterError
      } = await supabase.from('chapters').update({
        name: chapterName.trim()
      }).eq('id', chapter.id);
      if (chapterError) throw chapterError;

      // Handle portfolio operations
      for (const portfolio of portfolios) {
        if (portfolio.isNew) {
          // Add new portfolio
          const newPortfolioId = uuidv4();
          const {
            error: portfolioError
          } = await supabase.from('portfolios').insert({
            id: newPortfolioId,
            name: portfolio.name.trim(),
            chapter_id: chapter.id
          });
          if (portfolioError) throw portfolioError;

          // Update the portfolio with the real ID for programme operations
          portfolio.id = newPortfolioId;
        } else if (portfolio.originalName && portfolio.name !== portfolio.originalName) {
          // Update existing portfolio
          const {
            error: portfolioError
          } = await supabase.from('portfolios').update({
            name: portfolio.name.trim()
          }).eq('id', portfolio.id);
          if (portfolioError) throw portfolioError;
        }

        // Handle programme operations for this portfolio
        for (const programme of portfolio.programmes) {
          if (programme.isNew) {
            // Add new programme
            const {
              error: programmeError
            } = await supabase.from('programmes').insert({
              id: uuidv4(),
              name: programme.name.trim(),
              portfolio_id: portfolio.id
            });
            if (programmeError) throw programmeError;
          } else if (programme.originalName && programme.name !== programme.originalName) {
            // Update existing programme
            const {
              error: programmeError
            } = await supabase.from('programmes').update({
              name: programme.name.trim()
            }).eq('id', programme.id);
            if (programmeError) throw programmeError;
          }
        }
      }
      toast.success("Chapter updated successfully");
      onChapterUpdated();
      onOpenChange(false);
    } catch (err) {
      console.error("Error updating chapter:", err);
      setError("Failed to update chapter. Please try again.");
      toast.error("Failed to update chapter");
    } finally {
      setIsSubmitting(false);
    }
  };
  const addPortfolio = () => {
    const newPortfolio: EditablePortfolio = {
      id: `temp-${Date.now()}`,
      name: "",
      isNew: true,
      isEditing: true,
      programmes: []
    };
    setPortfolios([...portfolios, newPortfolio]);
  };
  const addProgramme = (portfolioId: string) => {
    setPortfolios(portfolios.map(portfolio => {
      if (portfolio.id === portfolioId) {
        const newProgramme: EditableProgramme = {
          id: `temp-${Date.now()}`,
          name: "",
          portfolio_id: portfolioId,
          isNew: true,
          isEditing: true
        };
        return {
          ...portfolio,
          programmes: [...portfolio.programmes, newProgramme]
        };
      }
      return portfolio;
    }));
  };
  const editPortfolio = (portfolioId: string) => {
    setPortfolios(portfolios.map(p => p.id === portfolioId ? {
      ...p,
      isEditing: true,
      originalName: p.originalName || p.name
    } : p));
  };
  const savePortfolio = (portfolioId: string) => {
    setPortfolios(portfolios.map(p => p.id === portfolioId ? {
      ...p,
      isEditing: false
    } : p));
  };
  const cancelEditPortfolio = (portfolioId: string) => {
    setPortfolios(portfolios.map(p => {
      if (p.id === portfolioId) {
        if (p.isNew) {
          return null; // Will be filtered out
        }
        return {
          ...p,
          isEditing: false,
          name: p.originalName || p.name
        };
      }
      return p;
    }).filter(Boolean) as EditablePortfolio[]);
  };
  const deletePortfolio = async (portfolioId: string) => {
    try {
      if (!portfolioId.startsWith('temp-')) {
        // Delete programmes first (due to foreign key constraint)
        const {
          error: programmesError
        } = await supabase.from('programmes').delete().eq('portfolio_id', portfolioId);
        if (programmesError) throw programmesError;

        // Then delete the portfolio
        const {
          error
        } = await supabase.from('portfolios').delete().eq('id', portfolioId);
        if (error) throw error;
      }

      // Remove from local state
      setPortfolios(portfolios.filter(p => p.id !== portfolioId));
      if (!portfolioId.startsWith('temp-')) {
        toast.success("Portfolio deleted successfully");
      }
    } catch (err) {
      console.error("Error deleting portfolio:", err);
      toast.error("Failed to delete portfolio");
    }
  };
  const editProgramme = (portfolioId: string, programmeId: string) => {
    setPortfolios(portfolios.map(portfolio => {
      if (portfolio.id === portfolioId) {
        return {
          ...portfolio,
          programmes: portfolio.programmes.map(pr => pr.id === programmeId ? {
            ...pr,
            isEditing: true,
            originalName: pr.originalName || pr.name
          } : pr)
        };
      }
      return portfolio;
    }));
  };
  const saveProgramme = (portfolioId: string, programmeId: string) => {
    setPortfolios(portfolios.map(portfolio => {
      if (portfolio.id === portfolioId) {
        return {
          ...portfolio,
          programmes: portfolio.programmes.map(pr => pr.id === programmeId ? {
            ...pr,
            isEditing: false
          } : pr)
        };
      }
      return portfolio;
    }));
  };
  const cancelEditProgramme = (portfolioId: string, programmeId: string) => {
    setPortfolios(portfolios.map(portfolio => {
      if (portfolio.id === portfolioId) {
        return {
          ...portfolio,
          programmes: portfolio.programmes.map(pr => {
            if (pr.id === programmeId) {
              if (pr.isNew) {
                return null; // Will be filtered out
              }
              return {
                ...pr,
                isEditing: false,
                name: pr.originalName || pr.name
              };
            }
            return pr;
          }).filter(Boolean) as EditableProgramme[]
        };
      }
      return portfolio;
    }));
  };
  const deleteProgramme = async (portfolioId: string, programmeId: string) => {
    try {
      if (!programmeId.startsWith('temp-')) {
        // Delete from database
        const {
          error
        } = await supabase.from('programmes').delete().eq('id', programmeId);
        if (error) throw error;
      }

      // Remove from local state
      setPortfolios(portfolios.map(portfolio => {
        if (portfolio.id === portfolioId) {
          return {
            ...portfolio,
            programmes: portfolio.programmes.filter(pr => pr.id !== programmeId)
          };
        }
        return portfolio;
      }));
      if (!programmeId.startsWith('temp-')) {
        toast.success("Programme deleted successfully");
      }
    } catch (err) {
      console.error("Error deleting programme:", err);
      toast.error("Failed to delete programme");
    }
  };
  const updatePortfolioName = (portfolioId: string, name: string) => {
    setPortfolios(portfolios.map(p => p.id === portfolioId ? {
      ...p,
      name
    } : p));
  };
  const updateProgrammeName = (portfolioId: string, programmeId: string, name: string) => {
    setPortfolios(portfolios.map(portfolio => {
      if (portfolio.id === portfolioId) {
        return {
          ...portfolio,
          programmes: portfolio.programmes.map(pr => pr.id === programmeId ? {
            ...pr,
            name
          } : pr)
        };
      }
      return portfolio;
    }));
  };
  return <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[700px] max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Chapter</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-6 pt-4">
          <div className="space-y-2">
            <Label htmlFor="chapterName">Chapter Name</Label>
            <Input id="chapterName" value={chapterName} onChange={e => {
            setChapterName(e.target.value);
            setError("");
          }} placeholder="Enter chapter name" />
          </div>

          {/* Portfolios and Programmes Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>Portfolios & Programmes</Label>
              <Button type="button" variant="outline" size="sm" onClick={addPortfolio} className="text-blue-600 border-none">
                <Plus className="h-4 w-4 mr-1" />
                Add Portfolio
              </Button>
            </div>
            
            {portfolios.length > 0 ? <div className="space-y-4">
                {portfolios.map(portfolio => <div key={portfolio.id} className="border rounded-lg p-4 bg-gray-50">
                    {/* Portfolio Header */}
                    <div className="flex items-center gap-2 mb-3">
                      {portfolio.isEditing ? <>
                          <Input value={portfolio.name} onChange={e => updatePortfolioName(portfolio.id, e.target.value)} placeholder="Portfolio name" className="flex-1 bg-white" />
                          <Button type="button" size="sm" variant="ghost" onClick={() => savePortfolio(portfolio.id)} disabled={!portfolio.name.trim()}>
                            <Check className="h-4 w-4 text-green-600" />
                          </Button>
                          <Button type="button" size="sm" variant="ghost" onClick={() => cancelEditPortfolio(portfolio.id)}>
                            <X className="h-4 w-4 text-red-600" />
                          </Button>
                        </> : <>
                          <div className="flex-1">
                            <h4 className="font-medium text-lg">{portfolio.name}</h4>
                          </div>
                          <Button type="button" size="sm" variant="ghost" onClick={() => editPortfolio(portfolio.id)}>
                            <Edit3 className="h-4 w-4 text-gray-600" />
                          </Button>
                          <Button type="button" size="sm" variant="ghost" onClick={() => addProgramme(portfolio.id)} className="text-blue-600">
                            <Plus className="h-4 w-4" />
                          </Button>
                          <Button type="button" size="sm" variant="ghost" onClick={() => deletePortfolio(portfolio.id)}>
                            <Trash2 className="h-4 w-4 text-red-600" />
                          </Button>
                        </>}
                    </div>

                    {/* Programmes under this Portfolio */}
                    {portfolio.programmes.length > 0 ? <div className="space-y-2 pl-4">
                        <Label className="text-sm text-gray-600">Programmes:</Label>
                        {portfolio.programmes.map(programme => <div key={programme.id} className="flex items-center gap-2 p-2 bg-white rounded border">
                            {programme.isEditing ? <>
                                <Input value={programme.name} onChange={e => updateProgrammeName(portfolio.id, programme.id, e.target.value)} placeholder="Programme name" className="flex-1" />
                                <Button type="button" size="sm" variant="ghost" onClick={() => saveProgramme(portfolio.id, programme.id)} disabled={!programme.name.trim()}>
                                  <Check className="h-4 w-4 text-green-600" />
                                </Button>
                                <Button type="button" size="sm" variant="ghost" onClick={() => cancelEditProgramme(portfolio.id, programme.id)}>
                                  <X className="h-4 w-4 text-red-600" />
                                </Button>
                              </> : <>
                                <span className="flex-1 text-sm">{programme.name}</span>
                                <Button type="button" size="sm" variant="ghost" onClick={() => editProgramme(portfolio.id, programme.id)}>
                                  <Edit3 className="h-4 w-4 text-gray-600" />
                                </Button>
                                <Button type="button" size="sm" variant="ghost" onClick={() => deleteProgramme(portfolio.id, programme.id)}>
                                  <Trash2 className="h-4 w-4 text-red-600" />
                                </Button>
                              </>}
                          </div>)}
                      </div> : <div className="pl-4">
                        <p className="text-sm text-gray-500">No programmes in this portfolio</p>
                      </div>}
                  </div>)}
              </div> : <p className="text-sm text-gray-500">No portfolios found</p>}
          </div>
          
          {error && <p className="text-sm text-red-500">{error}</p>}
          
          <DialogFooter className="pt-4">
            <Button variant="outline" onClick={() => onOpenChange(false)} type="button" disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Updating..." : "Update Chapter"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>;
};
export default EditChapterModal;