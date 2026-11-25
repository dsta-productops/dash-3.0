// @ts-nocheck
import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { X, Check } from "lucide-react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";

interface ChapterOption {
  id: string;
  name: string;
}

interface ProjectOption {
  id: string;
  name: string;
  chapter_id: string;
  portfolio_name?: string | null;
  programme_name?: string | null;
}

interface SharedProjectRow {
  id: string;
  project_id: string;
  name: string;
  chapter_id?: string;
  portfolio_name?: string | null;
}

interface ShareProjectToStaffDialogProps {
  staffId: string;
  staffName?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChange?: () => void;
}

const ShareProjectToStaffDialog: React.FC<ShareProjectToStaffDialogProps> = ({
  staffId,
  staffName,
  open,
  onOpenChange,
  onChange,
}) => {
  const { supabaseUser } = useAuth();
  const [chapters, setChapters] = useState<ChapterOption[]>([]);
  const [allProjects, setAllProjects] = useState<ProjectOption[]>([]);
  const [memberProjectIds, setMemberProjectIds] = useState<Set<string>>(new Set());
  const [shared, setShared] = useState<SharedProjectRow[]>([]);
  const [selectedChapterId, setSelectedChapterId] = useState<string>("");
  const [selectedPortfolio, setSelectedPortfolio] = useState<string>("");
  const [selectedProgramme, setSelectedProgramme] = useState<string>("");
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [chaptersRes, projectsRes, teamRes, sharedRes] = await Promise.all([
        supabase.from("chapters").select("id, name").order("name"),
        supabase
          .from("projects")
          .select("id, name, chapter_id, portfolio_name, programme_name, is_archived")
          .eq("is_archived", false)
          .order("name"),
        supabase
          .from("project_team_members")
          .select("project_id")
          .eq("team_member_id", staffId),
        supabase
          .from("project_shared_viewers")
          .select("id, project_id")
          .eq("nominal_roll_id", staffId),
      ]);

      if (chaptersRes.error) throw chaptersRes.error;
      if (projectsRes.error) throw projectsRes.error;
      if (teamRes.error) throw teamRes.error;
      if (sharedRes.error) throw sharedRes.error;

      const filteredChapters = (chaptersRes.data || []).filter(
        (c: any) =>
          c.id !== "benchmarks" && !c.id?.toLowerCase().includes("benchmark") &&
          !c.name?.toLowerCase().includes("benchmark")
      );

      const filteredProjects = (projectsRes.data || []).filter(
        (p: any) =>
          p.chapter_id !== "benchmarks" &&
          !p.chapter_id?.toLowerCase().includes("benchmark")
      );

      const projectsById = new Map(
        (projectsRes.data || []).map((p: any) => [p.id, p])
      );

      setChapters(filteredChapters);
      setAllProjects(filteredProjects);
      setMemberProjectIds(new Set((teamRes.data || []).map((t: any) => t.project_id)));
      setShared(
        (sharedRes.data || []).map((row: any) => {
          const proj: any = projectsById.get(row.project_id);
          return {
            id: row.id,
            project_id: row.project_id,
            name: proj?.name || row.project_id,
            chapter_id: proj?.chapter_id,
            portfolio_name: proj?.portfolio_name,
          };
        })
      );
    } catch (err) {
      console.error("Error loading share data:", err);
      toast.error("Failed to load projects");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && staffId) {
      setSelectedChapterId("");
      setSelectedPortfolio("");
      setSelectedProgramme("");
      setSelectedProjectIds([]);
      fetchData();
    }
  }, [open, staffId]);

  const sharedProjectIds = useMemo(
    () => new Set(shared.map((s) => s.project_id)),
    [shared]
  );

  const projectsInChapter = useMemo(
    () =>
      allProjects.filter(
        (p) =>
          (!selectedChapterId || p.chapter_id === selectedChapterId) &&
          !sharedProjectIds.has(p.id) &&
          !memberProjectIds.has(p.id)
      ),
    [allProjects, selectedChapterId, sharedProjectIds, memberProjectIds]
  );

  const portfolioOptions = useMemo(() => {
    const set = new Set<string>();
    projectsInChapter.forEach((p) => {
      if (p.portfolio_name) set.add(p.portfolio_name);
    });
    return Array.from(set).sort();
  }, [projectsInChapter]);

  const projectsInPortfolio = useMemo(
    () =>
      projectsInChapter.filter(
        (p) => !selectedPortfolio || p.portfolio_name === selectedPortfolio
      ),
    [projectsInChapter, selectedPortfolio]
  );

  const programmeOptions = useMemo(() => {
    const set = new Set<string>();
    projectsInPortfolio.forEach((p) => {
      if (p.programme_name) set.add(p.programme_name);
    });
    return Array.from(set).sort();
  }, [projectsInPortfolio]);

  const availableProjects = useMemo(
    () =>
      projectsInPortfolio.filter(
        (p) => !selectedProgramme || p.programme_name === selectedProgramme
      ),
    [projectsInPortfolio, selectedProgramme]
  );

  const handleAdd = async () => {
    if (selectedProjectIds.length === 0) return;
    setSaving(true);
    try {
      const rows = selectedProjectIds.map((pid) => ({
        project_id: pid,
        nominal_roll_id: staffId,
        shared_by: supabaseUser?.id || null,
      }));
      const { error } = await supabase.from("project_shared_viewers").insert(rows);
      if (error) throw error;
      toast.success(
        selectedProjectIds.length === 1
          ? "Project shared with staff"
          : `${selectedProjectIds.length} projects shared with staff`
      );
      setSelectedProjectIds([]);
      await fetchData();
      onChange?.();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to share project");
    } finally {
      setSaving(false);
    }
  };

  const toggleProject = (id: string) => {
    setSelectedProjectIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const handleRemove = async (rowId: string) => {
    try {
      const { error } = await supabase
        .from("project_shared_viewers")
        .delete()
        .eq("id", rowId);
      if (error) throw error;
      toast.success("Removed shared access");
      await fetchData();
      onChange?.();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to remove access");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Share a project</DialogTitle>
          <DialogDescription>
            {staffName ? `Grant ${staffName}` : "Grant this staff member"} visibility to additional projects. They will appear under "Shared Projects".
          </DialogDescription>
        </DialogHeader>

        <div className="py-2 space-y-4">
          <div className="space-y-3">
            <div>
              <p className="text-xs font-medium text-neutral-700 mb-1">Chapter</p>
              <Select
                value={selectedChapterId}
                onValueChange={(v) => {
                  setSelectedChapterId(v);
                  setSelectedPortfolio("");
                  setSelectedProgramme("");
                  setSelectedProjectIds([]);
                }}
                disabled={loading}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a chapter" />
                </SelectTrigger>
                <SelectContent>
                  {chapters.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <p className="text-xs font-medium text-neutral-700 mb-1">Portfolio</p>
              <Select
                value={selectedPortfolio}
                onValueChange={(v) => {
                  setSelectedPortfolio(v);
                  setSelectedProgramme("");
                  setSelectedProjectIds([]);
                }}
                disabled={!selectedChapterId || portfolioOptions.length === 0}
              >
                <SelectTrigger>
                  <SelectValue
                    placeholder={
                      !selectedChapterId
                        ? "Select a chapter first"
                        : portfolioOptions.length === 0
                        ? "No portfolios available"
                        : "Select a portfolio"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {portfolioOptions.map((name) => (
                    <SelectItem key={name} value={name}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <p className="text-xs font-medium text-neutral-700 mb-1">Programme</p>
              <Select
                value={selectedProgramme}
                onValueChange={(v) => {
                  setSelectedProgramme(v);
                  setSelectedProjectIds([]);
                }}
                disabled={!selectedPortfolio || programmeOptions.length === 0}
              >
                <SelectTrigger>
                  <SelectValue
                    placeholder={
                      !selectedPortfolio
                        ? "Select a portfolio first"
                        : programmeOptions.length === 0
                        ? "No programmes available"
                        : "Select a programme"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {programmeOptions.map((name) => (
                    <SelectItem key={name} value={name}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs font-medium text-neutral-700">
                  Project{selectedProjectIds.length > 0 ? ` (${selectedProjectIds.length} selected)` : ""}
                </p>
                {availableProjects.length > 0 && (
                  <button
                    type="button"
                    className="text-xs text-blue-600 hover:text-blue-800"
                    onClick={() =>
                      setSelectedProjectIds(
                        selectedProjectIds.length === availableProjects.length
                          ? []
                          : availableProjects.map((p) => p.id)
                      )
                    }
                  >
                    {selectedProjectIds.length === availableProjects.length
                      ? "Clear all"
                      : "Select all"}
                  </button>
                )}
              </div>
              <div className="border rounded-md max-h-48 overflow-y-auto">
                {!selectedChapterId ? (
                  <p className="text-sm text-neutral-500 p-3">Select a chapter first</p>
                ) : availableProjects.length === 0 ? (
                  <p className="text-sm text-neutral-500 p-3">No projects available</p>
                ) : (
                  <ul className="divide-y">
                    {availableProjects.map((p) => {
                      const checked = selectedProjectIds.includes(p.id);
                      return (
                        <li key={p.id}>
                          <label className="flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-neutral-50">
                            <Checkbox
                              checked={checked}
                              onCheckedChange={() => toggleProject(p.id)}
                            />
                            <span className="text-sm">{p.name}</span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                onClick={handleAdd}
                disabled={selectedProjectIds.length === 0 || saving}
                size="sm"
              >
                {saving
                  ? "Adding…"
                  : `Add project${selectedProjectIds.length > 1 ? "s" : ""}`}
              </Button>
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-neutral-700 mb-2">
              Currently shared ({shared.length})
            </p>
            {loading ? (
              <p className="text-sm text-neutral-500">Loading…</p>
            ) : shared.length === 0 ? (
              <p className="text-sm text-neutral-500">No projects have been shared yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {shared.map((s) => (
                  <Badge
                    key={s.id}
                    variant="secondary"
                    className="flex items-center gap-1 pl-2 pr-1 py-1"
                  >
                    <span className="text-xs">{s.name}</span>
                    <button
                      type="button"
                      onClick={() => handleRemove(s.id)}
                      className="ml-1 rounded-full hover:bg-neutral-300 p-0.5"
                      aria-label="Remove"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ShareProjectToStaffDialog;
