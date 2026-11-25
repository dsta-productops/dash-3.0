// @ts-nocheck
import React, { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import RichTextEditor from "./RichTextEditor";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const ROLE_OPTIONS = [
  { value: "superadmin", label: "Superadmin" },
  { value: "uxsc", label: "UXSC" },
  { value: "user_di", label: "Regular User" },
  { value: "user_non_di", label: "DSTA User" },
];

const CreateNotificationModal = ({ open, onOpenChange, announcement, onSaved }) => {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState<"general" | "project">("general");
  const [publishOption, setPublishOption] = useState<"draft" | "now" | "scheduled">("now");
  const [scheduledDate, setScheduledDate] = useState<Date | undefined>(undefined);
  const [scheduledTime, setScheduledTime] = useState("09:00");
  const [saving, setSaving] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isScheduled, setIsScheduled] = useState(false);
  const [visibleRoles, setVisibleRoles] = useState<string[]>(["all"]);

  const isEditing = !!announcement;
  const allRolesChecked = visibleRoles.includes("all") || ROLE_OPTIONS.every(r => visibleRoles.includes(r.value));

  useEffect(() => {
    if (announcement) {
      setTitle(announcement.title);
      setContent(announcement.content);
      setCategory(announcement.category || "notifications");
      const vis = announcement.visibility || ["all"];
      setVisibleRoles(Array.isArray(vis) ? vis : [vis]);
      if (announcement.is_published) {
        setPublishOption("now");
        setIsScheduled(false);
      } else if (announcement.published_at) {
        setPublishOption("now");
        setIsScheduled(true);
        const d = new Date(announcement.published_at);
        setScheduledDate(d);
        setScheduledTime(format(d, "HH:mm"));
      } else {
        setPublishOption("draft");
      }
    } else {
      setTitle("");
      setContent("");
      setCategory("notifications");
      setPublishOption("now");
      setScheduledDate(undefined);
      setScheduledTime("09:00");
      setIsScheduled(false);
      setVisibleRoles(["all"]);
    }
  }, [announcement, open]);

  const handleClose = () => {
    setShowConfirm(true);
  };

  const handleConfirmClose = () => {
    setShowConfirm(false);
    onOpenChange(false);
  };

  const toggleRole = (roleValue: string) => {
    setVisibleRoles((prev) => {
      // If toggling "all"
      if (roleValue === "all") {
        return prev.includes("all") ? [] : ["all"];
      }
      // Remove "all" when individual roles are toggled
      let next = prev.filter(r => r !== "all");
      if (next.includes(roleValue)) {
        next = next.filter(r => r !== roleValue);
      } else {
        next.push(roleValue);
      }
      // If all individual roles are checked, switch to "all"
      if (ROLE_OPTIONS.every(r => next.includes(r.value))) {
        return ["all"];
      }
      return next;
    });
  };

  const handleSave = async (option: "draft" | "now" = "now") => {
    if (!title.trim() || !content.trim()) { toast.error("Title and content are required"); return; }
    if (visibleRoles.length === 0) { toast.error("Please select at least one role"); return; }

    if (isScheduled && (!scheduledDate)) {
      toast.error("Please select a scheduled date");
      return;
    }

    let publishedAt = null;
    let isPublished = false;

    if (option === "now" && !isScheduled) {
      isPublished = true;
      publishedAt = announcement?.published_at || new Date().toISOString();
    } else if (isScheduled && option === "now") {
      isPublished = false;
      const [hours, minutes] = scheduledTime.split(":").map(Number);
      const scheduled = new Date(scheduledDate!);
      scheduled.setHours(hours, minutes, 0, 0);
      publishedAt = scheduled.toISOString();
    }

    setSaving(true);
    const payload = {
      title: title.trim(),
      content: content.trim(),
      category,
      is_published: isPublished,
      published_at: publishedAt,
      visibility: visibleRoles,
    };

    let error;
    if (isEditing) {
      ({ error } = await supabase.from("announcements").update(payload).eq("id", announcement.id));
    } else {
      ({ error } = await supabase.from("announcements").insert(payload));
    }
    setSaving(false);
    if (error) { toast.error("Failed to save notification"); return; }

    const msg = option === "draft" ? "Saved as draft" : isScheduled ? "Scheduled successfully" : isEditing ? "Notification updated" : "Notification published";
    toast.success(msg);
    onSaved();
    onOpenChange(false);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) handleClose(); }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" onPointerDownOutside={(e) => { e.preventDefault(); handleClose(); }} onEscapeKeyDown={(e) => { e.preventDefault(); handleClose(); }}>
          <DialogHeader>
            <DialogTitle>{isEditing ? "Edit Notification" : "Create Notification"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="title">Title</Label>
              <Input id="title" value={title} onChange={(e) => setTitle(e.target.value.slice(0, 85))} placeholder="Notification title" maxLength={85} />
              <p className="text-xs text-muted-foreground mt-1">{title.length}/85 characters</p>
            </div>
            <div>
              <Label>Description</Label>
              <div className="mt-1">
                <RichTextEditor content={content} onChange={setContent} />
              </div>
            </div>

            <div>
              <Label htmlFor="category">Type</Label>
              <Select value={category} onValueChange={(v) => setCategory(v as any)}>
                <SelectTrigger className="w-full mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="general">General</SelectItem>
                  <SelectItem value="project">Project</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="mb-2 block">Visible to</Label>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <Checkbox
                    checked={allRolesChecked}
                    onCheckedChange={() => toggleRole("all")}
                  />
                  <span className="text-sm">All Users</span>
                </label>
                {ROLE_OPTIONS.map((role) => (
                  <label key={role.value} className="flex items-center gap-2 cursor-pointer">
                    <Checkbox
                      checked={visibleRoles.includes("all") || visibleRoles.includes(role.value)}
                      onCheckedChange={() => toggleRole(role.value)}
                    />
                    <span className="text-sm">{role.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <Switch checked={isScheduled} onCheckedChange={setIsScheduled} id="schedule-toggle" />
                <Label htmlFor="schedule-toggle" className="text-sm font-medium cursor-pointer">Schedule publishing</Label>
              </div>

              {isScheduled && (
                <div className="flex items-end gap-3">
                  <div>
                    <Label className="text-xs text-muted-foreground mb-1 block">Date</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className={cn("w-[180px] justify-start text-left font-normal", !scheduledDate && "text-muted-foreground")}
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {scheduledDate ? format(scheduledDate, "dd MMM yyyy") : "Pick a date"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={scheduledDate}
                          onSelect={setScheduledDate}
                          disabled={(date) => date < new Date(new Date().setHours(0, 0, 0, 0))}
                          initialFocus
                          className={cn("p-3 pointer-events-auto")}
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground mb-1 block">Time</Label>
                    <Input
                      type="time"
                      value={scheduledTime}
                      onChange={(e) => setScheduledTime(e.target.value)}
                      className="w-[130px]"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end items-center gap-3 pt-2">
              <button type="button" onClick={handleClose} className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                Cancel
              </button>
              <Button variant="outline" onClick={() => handleSave("draft")} disabled={saving} className="border-primary text-primary hover:bg-primary/10">
                Save as Draft
              </Button>
              <Button onClick={() => handleSave("now")} disabled={saving}>
                {saving ? "Saving..." : isScheduled ? "Schedule" : "Publish Now"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={showConfirm} onOpenChange={setShowConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard changes?</AlertDialogTitle>
            <AlertDialogDescription>
              You have unsaved changes. Are you sure you want to close? Your changes will be lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Continue Editing</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmClose} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Discard</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default CreateNotificationModal;
