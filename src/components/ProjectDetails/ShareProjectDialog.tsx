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
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { X, Check } from "lucide-react";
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

interface ShareProjectDialogProps {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const ShareProjectDialog: React.FC<ShareProjectDialogProps> = ({
  projectId,
  open,
  onOpenChange,
}) => {
  const { supabaseUser } = useAuth();

  const [viewers, setViewers] = useState<SharedViewer[]>([]);
  const [allStaff, setAllStaff] = useState<NominalRollMember[]>([]);
  const [teamMemberIds, setTeamMemberIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [selectedStaffId, setSelectedStaffId] = useState<string>("");
  const [comboOpen, setComboOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [viewersRes, teamRes, staffRes] = await Promise.all([
        supabase
          .from("project_shared_viewers")
          .select(
            `id, nominal_roll_id, nominal_roll!inner(id, name, role, staff_type, appointment, is_archived)`
          )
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
    if (open && projectId) fetchData();
  }, [open, projectId]);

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

  const sharedIds = new Set(viewers.map((v) => v.nominal_roll_id));
  const availableStaff = allStaff.filter(
    (s) => !sharedIds.has(s.id) && !teamMemberIds.has(s.id)
  );
  const selectedStaff = allStaff.find((s) => s.id === selectedStaffId);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Share with team member</DialogTitle>
          <DialogDescription>
            Selected staff will see this project under "Shared Projects" and in their Pulse Check.
          </DialogDescription>
        </DialogHeader>

        <div className="py-2 space-y-4">
          <div>
            <p className="text-xs font-medium text-neutral-700 mb-2">Add a team member</p>
            <div className="border rounded-md">
              <Command>
                <CommandInput placeholder="Search staff..." />
                <CommandList className="max-h-[240px]">
                  <CommandEmpty>No staff found.</CommandEmpty>
                  <CommandGroup>
                    {availableStaff.map((s) => (
                      <CommandItem
                        key={s.id}
                        value={`${s.name} ${s.chapter || ""}`}
                        onSelect={() => setSelectedStaffId(s.id)}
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
            </div>
            <div className="mt-2 flex justify-end">
              <Button onClick={handleAdd} disabled={!selectedStaffId || saving} size="sm">
                {saving ? "Adding…" : selectedStaff ? `Add ${selectedStaff.name}` : "Add"}
              </Button>
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-neutral-700 mb-2">
              Currently shared with ({viewers.length})
            </p>
            {loading ? (
              <p className="text-sm text-neutral-500">Loading…</p>
            ) : viewers.length === 0 ? (
              <p className="text-sm text-neutral-500">No staff have been granted shared access yet.</p>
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
                    <button
                      type="button"
                      onClick={() => handleRemove(v.id)}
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

export default ShareProjectDialog;
