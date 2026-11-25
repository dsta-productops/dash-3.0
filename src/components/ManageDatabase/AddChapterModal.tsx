// @ts-nocheck
import React, { useState } from "react";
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
  programmes: Programme[];
}
interface Programme {
  id: string;
  name: string;
  portfolio_id: string;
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
interface AddChapterModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChapterAdded: () => void;
}
const AddChapterModal: React.FC<AddChapterModalProps> = ({
  open,
  onOpenChange,
  onChapterAdded
}) => {
  const [chapterName, setChapterName] = useState("");
  const [portfolios, setPortfolios] = useState<EditablePortfolio[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validation
    if (!chapterName.trim()) {
      setError("Chapter name is required");
      return;
    }
    setIsSubmitting(true);
    setError("");
    try {
      // Check for duplicate chapter name
      const { data: existingChapters, error: checkChapterError } = await supabase
        .from('chapters')
        .select('name')
        .eq('name', chapterName.trim())
        .limit(1);

      if (checkChapterError) {
        throw new Error(`Failed to check for duplicate chapter name: ${checkChapterError.message}`);
      }

      if (existingChapters && existingChapters.length > 0) {
        setError(`A chapter with the name "${chapterName.trim()}" already exists. Please choose a different name.`);
        setIsSubmitting(false);
        return;
      }

      // Check for duplicate portfolio names within the same chapter
      const portfolioNames = portfolios.map(p => p.name.trim().toLowerCase()).filter(name => name);
      const duplicatePortfolios = portfolioNames.filter((name, index) => portfolioNames.indexOf(name) !== index);
      
      if (duplicatePortfolios.length > 0) {
        setError(`Duplicate portfolio names found: ${duplicatePortfolios.join(', ')}. Please ensure all portfolio names are unique.`);
        setIsSubmitting(false);
        return;
      }

      // Check for duplicate programme names within each portfolio
      for (const portfolio of portfolios) {
        const programmeNames = portfolio.programmes.map(pr => pr.name.trim().toLowerCase()).filter(name => name);
        const duplicateProgrammes = programmeNames.filter((name, index) => programmeNames.indexOf(name) !== index);
        
        if (duplicateProgrammes.length > 0) {
          setError(`Duplicate programme names found in portfolio "${portfolio.name}": ${duplicateProgrammes.join(', ')}. Please ensure all programme names within each portfolio are unique.`);
          setIsSubmitting(false);
          return;
        }
      }

      // Check for existing portfolio names in database
      if (portfolios.length > 0) {
        const { data: existingPortfolios, error: checkPortfolioError } = await supabase
          .from('portfolios')
          .select('name')
          .in('name', portfolios.map(p => p.name.trim()));

        if (checkPortfolioError) {
          throw new Error(`Failed to check for duplicate portfolio names: ${checkPortfolioError.message}`);
        }

        if (existingPortfolios && existingPortfolios.length > 0) {
          const duplicateNames = existingPortfolios.map(p => p.name);
          setError(`Portfolio names already exist: ${duplicateNames.join(', ')}. Please choose different names.`);
          setIsSubmitting(false);
          return;
        }
      }

      // Check for existing programme names in database
      const allProgrammes = portfolios.flatMap(p => p.programmes).filter(pr => pr.name.trim());
      if (allProgrammes.length > 0) {
        const { data: existingProgrammes, error: checkProgrammeError } = await supabase
          .from('programmes')
          .select('name')
          .in('name', allProgrammes.map(pr => pr.name.trim()));

        if (checkProgrammeError) {
          throw new Error(`Failed to check for duplicate programme names: ${checkProgrammeError.message}`);
        }

        if (existingProgrammes && existingProgrammes.length > 0) {
          const duplicateNames = existingProgrammes.map(pr => pr.name);
          setError(`Programme names already exist: ${duplicateNames.join(', ')}. Please choose different names.`);
          setIsSubmitting(false);
          return;
        }
      }

      const newChapterId = chapterName.toLowerCase().replace(/\s+/g, '-');

      // Create the chapter
      const {
        error: chapterError
      } = await supabase.from('chapters').insert({
        id: newChapterId,
        name: chapterName.trim()
      });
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
            chapter_id: newChapterId
          });
          if (portfolioError) throw portfolioError;

          // Handle programme operations for this portfolio
          for (const programme of portfolio.programmes) {
            if (programme.isNew) {
              // Add new programme
              const {
                error: programmeError
              } = await supabase.from('programmes').insert({
                id: uuidv4(),
                name: programme.name.trim(),
                portfolio_id: newPortfolioId
              });
              if (programmeError) throw programmeError;
            }
          }
        }
      }
      toast.success("Chapter created successfully");
      onChapterAdded();
      onOpenChange(false);

      // Reset form
      setChapterName("");
      setPortfolios([]);
    } catch (err) {
      console.error("Error creating chapter:", err);
      setError("Failed to create chapter. Please try again.");
      toast.error("Failed to create chapter");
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
  const deletePortfolio = (portfolioId: string) => {
    setPortfolios(portfolios.filter(p => p.id !== portfolioId));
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
  const deleteProgramme = (portfolioId: string, programmeId: string) => {
    setPortfolios(portfolios.map(portfolio => {
      if (portfolio.id === portfolioId) {
        return {
          ...portfolio,
          programmes: portfolio.programmes.filter(pr => pr.id !== programmeId)
        };
      }
      return portfolio;
    }));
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
          <DialogTitle>Add New Chapter</DialogTitle>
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
                          <Button type="button" size="sm" variant="ghost" onClick={() => savePortfolio(portfolio.id)} disabled={!portfolio.name.trim()} className="text-green-500 group-hover:text-green-600 hover:bg-gray-100 transition-colors rounded-full ">
                            <Check className="h-4 w-4 text-green-600" />
                          </Button>
                          <Button type="button" size="sm" variant="ghost" onClick={() => cancelEditPortfolio(portfolio.id)} className="text-red-500 group-hover:text-red-600 hover:bg-gray-100 transition-colors rounded-full ">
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
              </div> : <p className="text-sm text-gray-500">No portfolios added yet</p>}
          </div>
          
          {error && <p className="text-sm text-red-500">{error}</p>}
          
          <DialogFooter className="pt-4">
            <Button variant="outline" onClick={() => onOpenChange(false)} type="button" disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Creating..." : "Create Chapter"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>;
};
export default AddChapterModal;