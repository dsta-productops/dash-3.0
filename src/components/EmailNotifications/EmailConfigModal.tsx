// @ts-nocheck
import React, { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Badge } from "@/components/ui/badge";
import { X, Plus } from "lucide-react";
import { toast } from "sonner";

interface EmailConfigModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (data: any) => void;
  editConfig?: any;
}

const EmailConfigModal: React.FC<EmailConfigModalProps> = ({
  open, onOpenChange, onSave, editConfig,
}) => {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [emailType, setEmailType] = useState("pulse_update");
  const [frequency, setFrequency] = useState("manual");
  const [scheduleWeek, setScheduleWeek] = useState(1);
  const [scheduleDayOfWeek, setScheduleDayOfWeek] = useState(1);
  const [recipients, setRecipients] = useState("uxsc_members");
  const [isActive, setIsActive] = useState(true);
  const [additionalEmails, setAdditionalEmails] = useState<string[]>([]);
  const [emailInput, setEmailInput] = useState("");
  const [customPrompt, setCustomPrompt] = useState("");
  const [directory, setDirectory] = useState<Array<{ id: string; name: string; email: string; role?: string | null; uxsc?: boolean }>>([]);
  const [directorySearch, setDirectorySearch] = useState("");
  const [directoryLoading, setDirectoryLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      setDirectoryLoading(true);
      const { data } = await supabase
        .from("nominal_roll")
        .select("id, name, email_address, role, uxsc")
        .eq("is_archived", false)
        .not("email_address", "is", null)
        .order("name", { ascending: true })
        .limit(1000);
      if (cancelled) return;
      const rows = (data || [])
        .filter((r: any) => r.email_address && r.email_address.trim())
        .map((r: any) => ({ id: r.id, name: r.name, email: r.email_address.trim(), role: r.role, uxsc: !!r.uxsc }));
      // Dedupe by email
      const seen = new Set<string>();
      const unique = rows.filter((r) => {
        const key = r.email.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      setDirectory(unique);
      setDirectoryLoading(false);
    })();
    return () => { cancelled = true; };
  }, [open]);

  // Emails covered by the selected recipient group (locked-in via the dropdown, not editable individually)
  const groupCoveredEmails = useMemo(() => {
    const set = new Set<string>();
    if (recipients === "uxsc_members") {
      directory.filter((p) => p.uxsc).forEach((p) => set.add(p.email.toLowerCase()));
    } else if (recipients === "all") {
      directory.forEach((p) => set.add(p.email.toLowerCase()));
    }
    // project_team is project-scoped — cannot be resolved here
    // select_manually covers nobody by default; user picks individually
    return set;
  }, [recipients, directory]);


  useEffect(() => {
    if (editConfig) {
      setTitle(editConfig.title || "");
      setDescription(editConfig.description || "");
      setEmailType(editConfig.email_type || "pulse_update");
      setFrequency(editConfig.frequency || "manual");
      setScheduleWeek(editConfig.schedule_week || 1);
      setScheduleDayOfWeek(editConfig.schedule_day_of_week ?? 1);
      setRecipients(editConfig.recipients || "uxsc_members");
      setIsActive(editConfig.is_active ?? true);
      setAdditionalEmails(editConfig.additional_emails || []);
      setCustomPrompt(editConfig.custom_prompt || "");
    } else {
      setTitle("");
      setDescription("");
      setEmailType("pulse_update");
      setFrequency("manual");
      setScheduleWeek(1);
      setScheduleDayOfWeek(1);
      setRecipients("uxsc_members");
      setIsActive(true);
      setAdditionalEmails([]);
      setCustomPrompt("");
    }
    setEmailInput("");
  }, [editConfig, open]);

  const isValidEmail = (email: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const addEmail = () => {
    const trimmed = emailInput.trim();
    if (!trimmed) return;
    if (!isValidEmail(trimmed)) {
      toast.error("Invalid email format");
      return;
    }
    if (additionalEmails.includes(trimmed)) {
      toast.error("Email already added");
      return;
    }
    setAdditionalEmails([...additionalEmails, trimmed]);
    setEmailInput("");
  };

  const removeEmail = (email: string) => {
    setAdditionalEmails(additionalEmails.filter((e) => e !== email));
  };

  const handleSave = () => {
    if (!title.trim()) {
      toast.error("Title is required");
      return;
    }
    onSave({
      title: title.trim(),
      description: description.trim() || null,
      email_type: emailType,
      frequency,
      schedule_week: frequency === "monthly" ? scheduleWeek : null,
      schedule_day_of_week: frequency === "monthly" ? scheduleDayOfWeek : null,
      recipients,
      is_active: isActive,
      additional_emails: additionalEmails.length > 0 ? additionalEmails : null,
      custom_prompt: customPrompt.trim() || null,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editConfig ? "Edit" : "Create"} Email Notification</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div>
            <Label>Title</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Monthly Pulse Summary" />
          </div>

          <div>
            <Label>Description</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What does this email do?" className="min-h-[60px]" />
          </div>

          <div>
            <Label>Email Type</Label>
            <Select value={emailType} onValueChange={setEmailType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="pulse_update">Pulse Check Update</SelectItem>
                <SelectItem value="pulse_reminder">Pulse Check Reminder</SelectItem>
                <SelectItem value="monthly_ai_summary">Monthly AI Summary</SelectItem>
                <SelectItem value="pulse_slack_format">Monthly Pulse (Slack format)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Frequency</Label>
            <RadioGroup value={frequency} onValueChange={setFrequency} className="flex gap-4 mt-1">
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="monthly" id="monthly" />
                <Label htmlFor="monthly" className="font-normal">Monthly</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="manual" id="manual" />
                <Label htmlFor="manual" className="font-normal">Manual Only</Label>
              </div>
            </RadioGroup>
          </div>

          {frequency === "monthly" && (
            <div className="space-y-3">
              <div>
                <Label>Which week</Label>
                <Select value={String(scheduleWeek)} onValueChange={(v) => setScheduleWeek(Number(v))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1st week</SelectItem>
                    <SelectItem value="2">2nd week</SelectItem>
                    <SelectItem value="3">3rd week</SelectItem>
                    <SelectItem value="4">4th week</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Which day</Label>
                <Select value={String(scheduleDayOfWeek)} onValueChange={(v) => setScheduleDayOfWeek(Number(v))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">Monday</SelectItem>
                    <SelectItem value="2">Tuesday</SelectItem>
                    <SelectItem value="3">Wednesday</SelectItem>
                    <SelectItem value="4">Thursday</SelectItem>
                    <SelectItem value="5">Friday</SelectItem>
                    <SelectItem value="6">Saturday</SelectItem>
                    <SelectItem value="0">Sunday</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          <div>
            <Label>Recipients</Label>
            <Select value={recipients} onValueChange={setRecipients}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="uxsc_members">UXSC Members</SelectItem>
                <SelectItem value="project_team">Project Team</SelectItem>
                <SelectItem value="all">All Users</SelectItem>
                <SelectItem value="select_manually">Select Manually</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground mt-1">
              {recipients === "select_manually"
                ? "Only the individuals you tick below (or add manually) will receive this email."
                : recipients === "project_team"
                  ? "Members of each project's team will receive the email. Ticking people below adds them on top."
                  : "Everyone in this group is auto-included (shown ticked and locked below). Tick extra people to add them on top."}
            </p>
          </div>

          <div>
            <Label>Additional Email Addresses</Label>
            <div className="flex gap-2 mt-1">
              <Input
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="user@example.com"
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addEmail(); } }}
              />
              <Button type="button" variant="outline" size="icon" onClick={addEmail}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            {additionalEmails.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {additionalEmails.map((email) => (
                  <Badge key={email} variant="secondary" className="gap-1 pr-1">
                    {email}
                    <button onClick={() => removeEmail(email)} className="ml-0.5 hover:text-destructive">
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
          </div>

          <div>
            <Label>
              {recipients === "select_manually" ? "Select Recipients from Directory" : "Select from Directory (extra recipients)"}
            </Label>
            <p className="text-xs text-muted-foreground mb-1.5">
              {recipients === "select_manually"
                ? "Pick individuals to send this email to. Only ticked people (plus any addresses added above) will receive it."
                : "People already covered by the recipient group are ticked and locked. Tick others to add them on top."}
            </p>
            <Input
              value={directorySearch}
              onChange={(e) => setDirectorySearch(e.target.value)}
              placeholder="Search by name, email, or role..."
              className="mb-2"
            />
            <ScrollArea className="h-48 rounded-md border">
              <div className="p-2 space-y-1">
                {directoryLoading ? (
                  <div className="text-xs text-muted-foreground p-2">Loading directory...</div>
                ) : (
                  (() => {
                    const q = directorySearch.trim().toLowerCase();
                    const filtered = q
                      ? directory.filter((p) =>
                          p.name?.toLowerCase().includes(q) ||
                          p.email.toLowerCase().includes(q) ||
                          (p.role || "").toLowerCase().includes(q)
                        )
                      : directory;
                    if (filtered.length === 0) {
                      return <div className="text-xs text-muted-foreground p-2">No matches.</div>;
                    }
                    return filtered.slice(0, 200).map((p) => {
                      const inGroup = groupCoveredEmails.has(p.email.toLowerCase());
                      const checked = inGroup || additionalEmails.includes(p.email);
                      return (
                        <label
                          key={p.id}
                          className={`flex items-center gap-2 px-2 py-1.5 rounded text-sm ${inGroup ? "opacity-70 cursor-not-allowed" : "hover:bg-muted cursor-pointer"}`}
                        >
                          <Checkbox
                            checked={checked}
                            disabled={inGroup}
                            onCheckedChange={(v) => {
                              if (inGroup) return;
                              if (v) {
                                if (!additionalEmails.includes(p.email)) {
                                  setAdditionalEmails([...additionalEmails, p.email]);
                                }
                              } else {
                                setAdditionalEmails(additionalEmails.filter((e) => e !== p.email));
                              }
                            }}
                          />
                          <div className="flex-1 min-w-0">
                            <div className="truncate font-medium flex items-center gap-1.5">
                              {p.name}
                              {inGroup && (
                                <Badge variant="outline" className="text-[10px] px-1 py-0 h-4 font-normal">via group</Badge>
                              )}
                              {p.uxsc && !inGroup && (
                                <Badge variant="outline" className="text-[10px] px-1 py-0 h-4 font-normal">UXSC</Badge>
                              )}
                            </div>
                            <div className="truncate text-xs text-muted-foreground">
                              {p.email}{p.role ? ` · ${p.role}` : ""}
                            </div>
                          </div>
                        </label>
                      );
                    });
                  })()
                )}
              </div>
            </ScrollArea>
          </div>


          <div>
            <Label>Custom Prompt / Email Instructions</Label>
            <Textarea
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              placeholder="Optional: Provide custom instructions for the AI-generated content or specify what the email should include. E.g. 'Focus on projects that are overdue and highlight key risks.'"
              className="min-h-[80px]"
            />
            <p className="text-xs text-muted-foreground mt-1">
              This prompt guides the AI when generating email content. Leave blank for the default template.
            </p>
          </div>

          <div className="flex items-center justify-between">
            <Label>Active</Label>
            <Switch checked={isActive} onCheckedChange={setIsActive} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSave}>{editConfig ? "Save Changes" : "Create"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default EmailConfigModal;
