// @ts-nocheck
import React, { useEffect, useState } from "react";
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
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Plus, X, Check, ChevronsUpDown, Users } from "lucide-react";
import { toast } from "sonner";
import { getMemberDisplayName } from "@/lib/utils/roleLabel";
import { cn } from "@/lib/utils";

interface SharedViewer {
  id: string;
  nominal_roll_id: string;
  name: string;
  role: string;
  staff_type?: string;
  appointment?: string;
}

interface NominalRollMember {
  id: string;
  name: string;
  role: string;
  staff_type?: string;
  appointment?: string;
  chapter?: string;
}

interface SharedViewersCardProps {
  projectId: string;
}

const SharedViewersCard: React.FC<SharedViewersCardProps> = ({ projectId }) => {
  const { canEdit, supabaseUser } = useAuth();
  const canManage = canEdit;

  const [viewers, setViewers] = useState<SharedViewer[]>([]);
  const [allStaff, setAllStaff] = useState<NominalRollMember[]>([]);
  const [teamMemberIds, setTeamMemberIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedStaffId, setSelectedStaffId] = useState<string>("");
  const [comboOpen, setComboOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Get current shared viewers + team members + all staff in parallel
      const [viewersRes, teamRes, staffRes] = await Promise.all([
        supabase
          .from("project_shared_viewers")
          .select(`id, nominal_roll_id, nominal_roll!inner(id, name, role, staff_type, appointment, is_archived)`)
          .eq("project_id", projectId)
          .eq("nominal_roll.is_archived", false),
        supabase
          .from("project_team_members")
          .select("team_member_id")
          .eq("project_id", projectId),
        supabase
          .from("nominal_roll")
          .select("id, name, role, staff_type, appointment, chapter")
          .eq("is_archived", false)
          .order("name"),
      ]);

      if (viewersRes.error) throw viewersRes.error;
      if (teamRes.error) throw teamRes.error;
      if (staffRes.error) throw staffRes.error;

      const mapped: SharedViewer[] = (viewersRes.data || [])
        .map((row: any) => ({
          id: row.id,
          nominal_roll_id: row.nominal_roll_id,
          name: row.nominal_roll?.name,
          role: row.nominal_roll?.role,
          staff_type: row.nominal_roll?.staff_type,
          appointment: row.nominal_roll?.appointment,
        }))
        .filter((v) => v.name);

      setViewers(mapped);
      setTeamMemberIds(new Set((teamRes.data || []).map((t: any) => t.team_member_id)));
      setAllStaff(staffRes.data || []);
    } catch (err) {
      console.error("Error loading shared viewers:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (projectId) fetchData();
  }, [projectId]);

  const handleAdd = async () => {
    if (!selectedStaffId) return;
    setSaving(true);
    try {
      const { error } = await supabase.from("project_shared_viewers").insert({
        project_id: projectId,
        nominal_roll_id: selectedStaffId,
        shared_by: supabaseUser?.id || null,
      });
      if (error) throw error;
      toast.success("Project shared with staff");
      setDialogOpen(false);
      setSelectedStaffId("");
      await fetchData();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to share project");
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (viewerId: string) => {
    try {
      const { error } = await supabase
        .from("project_shared_viewers")
        .delete()
        .eq("id", viewerId);
      if (error) throw error;
      toast.success("Removed shared access");
      await fetchData();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to remove access");
    }
  };

  if (!canManage && viewers.length === 0) return null;

  // Available staff = not already a team member, not already shared
  const sharedIds = new Set(viewers.map((v) => v.nominal_roll_id));
  const availableStaff = allStaff.filter(
    (s) => !sharedIds.has(s.id) && !teamMemberIds.has(s.id)
  );

  const selectedStaff = allStaff.find((s) => s.id === selectedStaffId);

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-6 mb-8">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-neutral-500" />
          <h3 className="text-base font-semibold text-neutral-900">Shared With</h3>
          <span className="text-xs text-neutral-500">
            ({viewers.length} {viewers.length === 1 ? "viewer" : "viewers"})
          </span>
        </div>
        {canManage && (
          <Button size="sm" variant="outline" onClick={() => setDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-1" /> Share
          </Button>
        )}
      </div>

      {loading ? (
        <p className="text-sm text-neutral-500">Loading…</p>
      ) : viewers.length === 0 ? (
        <p className="text-sm text-neutral-500">
          {canManage
            ? "No staff have been granted shared access yet."
            : "No shared viewers."}
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {viewers.map((v) => (
            <Badge
              key={v.id}
              variant="secondary"
              className="flex items-center gap-1 pl-2 pr-1 py-1"
            >
              <span className="text-xs">
                {getMemberDisplayName(v.name, v.role, v.staff_type, v.appointment)}
              </span>
              {canManage && (
                <button
                  type="button"
                  onClick={() => handleRemove(v.id)}
                  className="ml-1 rounded-full hover:bg-neutral-300 p-0.5"
                  aria-label="Remove"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </Badge>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Share project with staff</DialogTitle>
            <DialogDescription>
              Selected staff will see this project under "Shared Projects" and in their Pulse Check.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <Popover open={comboOpen} onOpenChange={setComboOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  className="w-full justify-between"
                >
                  {selectedStaff
                    ? getMemberDisplayName(
                        selectedStaff.name,
                        selectedStaff.role,
                        selectedStaff.staff_type,
                        selectedStaff.appointment
                      )
                    : "Select staff member..."}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[--radix-popover-trigger-width] p-0 bg-white" align="start">
                <Command>
                  <CommandInput placeholder="Search staff..." />
                  <CommandList>
                    <CommandEmpty>No staff found.</CommandEmpty>
                    <CommandGroup>
                      {availableStaff.map((s) => (
                        <CommandItem
                          key={s.id}
                          value={`${s.name} ${s.chapter || ""}`}
                          onSelect={() => {
                            setSelectedStaffId(s.id);
                            setComboOpen(false);
                          }}
                        >
                          <Check
                            className={cn(
                              "mr-2 h-4 w-4",
                              selectedStaffId === s.id ? "opacity-100" : "opacity-0"
                            )}
                          />
                          <div className="flex flex-col">
                            <span className="text-sm">
                              {getMemberDisplayName(s.name, s.role, s.staff_type, s.appointment)}
                            </span>
                            {s.chapter && (
                              <span className="text-xs text-neutral-500">{s.chapter}</span>
                            )}
                          </div>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleAdd} disabled={!selectedStaffId || saving}>
              {saving ? "Sharing…" : "Share"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SharedViewersCard;
