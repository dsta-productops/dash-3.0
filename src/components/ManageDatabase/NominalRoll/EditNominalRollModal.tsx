// @ts-nocheck
import React, { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { X } from "lucide-react";

interface Project {
  id: string;
  name: string;
}

interface NominalRollEntry {
  id: string;
  name: string;
  role: string;
  appointment: string;
  chapter: string;
  staff_type?: string;
  assignedProjects?: string[];
}

interface EditNominalRollModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEntryUpdated: () => void;
  entry: NominalRollEntry | null;
}

const EditNominalRollModal: React.FC<EditNominalRollModalProps> = ({
  open,
  onOpenChange,
  onEntryUpdated,
  entry
}) => {
  const { isSuperAdmin } = useAuth();
  const [formData, setFormData] = useState({
    name: "",
    role: "",
    appointment: "",
    chapter: "",
    staff_type: "dsta"
  });
  const [selectedProjects, setSelectedProjects] = useState<string[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const roles = ["UXA", "UXD"];
  const uxaAppointments = ["UXA", "Senior UXA", "Principal UXA", "Head"];
  const uxdAppointments = ["UXD", "Senior UXD", "UX Design Lead", "Senior UX Design Manager", "Head"];
  const [chapters, setChapters] = useState<string[]>([]);
  const [appointmentMismatch, setAppointmentMismatch] = useState(false);
  const [isCustomAppointment, setIsCustomAppointment] = useState(false);
  const [customAppointmentValue, setCustomAppointmentValue] = useState("");

  // Initialize form data when entry changes or modal opens
  useEffect(() => {
    if (entry && open) {
      setFormData({
        name: entry.name || "",
        role: entry.role || "",
        appointment: entry.appointment || "",
        chapter: entry.chapter || "",
        staff_type: entry.staff_type || "dsta"
      });
      
      // Check if appointment is custom (not in predefined lists)
      const allAppointments = [...uxaAppointments, ...uxdAppointments];
      if (entry.appointment && !allAppointments.includes(entry.appointment)) {
        setIsCustomAppointment(true);
        setCustomAppointmentValue(entry.appointment);
      } else {
        setIsCustomAppointment(false);
        setCustomAppointmentValue("");
      }
      
      setError("");
    }
  }, [entry, open]);

  // Fetch data when modal opens
  useEffect(() => {
    if (!open) return;

    const fetchData = async () => {
      // Fetch chapters
      const { data: chaptersData, error: chaptersError } = await supabase
        .from('chapters')
        .select('name')
        .order('name', { ascending: true });
      
      if (!chaptersError && chaptersData) {
        const chapterNames = chaptersData.map(c => c.name).filter(name => !name.toLowerCase().includes('benchmark'));
        // Add 'Core' if not already in the list
        if (!chapterNames.includes('Core')) {
          chapterNames.push('Core');
        }
        setChapters(chapterNames.sort());
      } else {
        // If fetch fails, at least include Core
        setChapters(['Core']);
      }

      // Fetch projects
      const { data: projectsData, error: projectsError } = await supabase
        .from('projects')
        .select('id, name')
        .eq('is_archived', false)
        .order('name', { ascending: true });
      
      if (!projectsError && projectsData) {
        setProjects(projectsData);
      }

      // Fetch current project assignments
      if (entry) {
        const { data: assignedData, error: assignedError } = await supabase
          .from('project_team_members')
          .select('project_id')
          .eq('team_member_id', entry.id);
        
        if (!assignedError && assignedData) {
          setSelectedProjects(assignedData.map(a => a.project_id));
        }
      }
    };

    fetchData();
  }, [open, entry]);

  const handleFormChange = (field: string, value: string) => {
    setFormData(prev => {
      const newData = { ...prev, [field]: value };
      
      // If role changes, reset custom appointment
      if (field === 'role') {
        setIsCustomAppointment(false);
        setCustomAppointmentValue("");
        
        if (prev.appointment) {
          const isUXA = value === 'UXA';
          const validAppointments = isUXA ? uxaAppointments : uxdAppointments;
          
          if (!validAppointments.includes(prev.appointment)) {
            setAppointmentMismatch(true);
          } else {
            setAppointmentMismatch(false);
          }
        }
      }
      
      // Check for appointment mismatch when appointment changes
      if (field === 'appointment' && prev.role) {
        const isUXA = prev.role === 'UXA';
        const validAppointments = isUXA ? uxaAppointments : uxdAppointments;
        
        // Don't show mismatch for custom appointments
        if (value === 'custom') {
          setAppointmentMismatch(false);
        } else {
          setAppointmentMismatch(value !== '' && !validAppointments.includes(value));
        }
      }
      
      // Reset mismatch when role is cleared
      if (field === 'role' && value === '') {
        setAppointmentMismatch(false);
      }
      
      return newData;
    });
    setError("");
  };

  const handleCustomAppointmentChange = (value: string) => {
    setCustomAppointmentValue(value);
    setFormData(prev => ({ ...prev, appointment: value }));
  };

  const toggleProject = (projectId: string) => {
    setSelectedProjects(prev => 
      prev.includes(projectId)
        ? prev.filter(id => id !== projectId)
        : [...prev, projectId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entry) return;

    // Validation
    if (!formData.name.trim() || !formData.role || !formData.appointment || !formData.chapter) {
      setError("All fields are required");
      return;
    }

    // Check for appointment mismatch before submitting
    if (appointmentMismatch) {
      setError("Please select an appointment that matches the selected role");
      return;
    }

    setIsSubmitting(true);
    setError("");

    try {
      // Update nominal roll entry
      const { error: updateError } = await supabase
        .from('nominal_roll')
        .update({
          name: formData.name.trim(),
          role: formData.role,
          appointment: formData.appointment,
          chapter: formData.chapter,
          staff_type: formData.staff_type
        })
        .eq('id', entry.id);

      if (updateError) throw updateError;

      // Delete existing project assignments
      await supabase
        .from('project_team_members')
        .delete()
        .eq('team_member_id', entry.id);

      // Insert new project assignments
      if (selectedProjects.length > 0) {
        const assignments = selectedProjects.map(projectId => ({
          project_id: projectId,
          team_member_id: entry.id
        }));

        const { error: assignError } = await supabase
          .from('project_team_members')
          .insert(assignments);

        if (assignError) throw assignError;
      }

      toast.success("Entry updated successfully");
      onEntryUpdated();
      onOpenChange(false);
    } catch (err) {
      console.error("Update failed:", err);
      const errorMessage = err instanceof Error ? err.message : "Failed to update entry";
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Edit Member Info</DialogTitle>
        </DialogHeader>
        
        <div className="flex-1 overflow-y-auto pr-2">
          <form onSubmit={handleSubmit} className="space-y-4 pt-4">
            <div className="space-y-2">
              <Label htmlFor="staff_type">Staff Type</Label>
              <Select 
                value={formData.staff_type} 
                onValueChange={(value) => handleFormChange('staff_type', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select staff type" />
                </SelectTrigger>
                <SelectContent className="bg-white">
                  <SelectItem value="dsta">DSTA</SelectItem>
                  <SelectItem value="dsta_iwf">DSTA-IWF</SelectItem>
                  {isSuperAdmin && (
                    <SelectItem value="dsta_iwf_non_di">DSTA-IWF (non-DI)</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input 
                id="name" 
                value={formData.name} 
                onChange={(e) => handleFormChange('name', e.target.value)}
                placeholder="Enter name" 
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="role">Role</Label>
              <Select 
                value={formData.role} 
                onValueChange={(value) => handleFormChange('role', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent className="bg-white">
                  {roles.map(role => (
                    <SelectItem key={role} value={role}>{role}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="appointment">Appointment</Label>
              {!isCustomAppointment ? (
                <>
                  <Select 
                    value={formData.appointment} 
                    onValueChange={(value) => {
                      if (value === 'custom') {
                        setIsCustomAppointment(true);
                        setFormData(prev => ({ ...prev, appointment: '' }));
                      } else {
                        handleFormChange('appointment', value);
                      }
                    }}
                    disabled={!formData.role}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={formData.role ? "Select appointment" : "Select role first"} />
                    </SelectTrigger>
                    <SelectContent className="bg-white">
                      {formData.role === 'UXA' ? (
                        <>
                          {uxaAppointments.map(appointment => (
                            <SelectItem key={appointment} value={appointment}>{appointment}</SelectItem>
                          ))}
                          <SelectItem value="custom" className="text-blue-600">+ Custom Appointment</SelectItem>
                        </>
                      ) : formData.role === 'UXD' ? (
                        <>
                          {uxdAppointments.map(appointment => (
                            <SelectItem key={appointment} value={appointment}>{appointment}</SelectItem>
                          ))}
                          <SelectItem value="custom" className="text-blue-600">+ Custom Appointment</SelectItem>
                        </>
                      ) : null}
                    </SelectContent>
                  </Select>
                  {appointmentMismatch && (
                    <p className="text-xs text-red-600">
                      {formData.role === 'UXA' 
                        ? 'Please select a valid UXA appointment (UXA, Senior UXA, Principal UXA, or Head)'
                        : 'Please select a valid UXD appointment (UXD, Senior UXD, UX Design Lead, Senior UX Design Manager, or Head)'}
                    </p>
                  )}
                </>
              ) : (
                <div className="space-y-2">
                  <Input
                    value={customAppointmentValue}
                    onChange={(e) => handleCustomAppointmentChange(e.target.value)}
                    placeholder="Enter custom appointment"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setIsCustomAppointment(false);
                      setCustomAppointmentValue("");
                      setFormData(prev => ({ ...prev, appointment: '' }));
                    }}
                    className="text-xs text-blue-600"
                  >
                    ← Back to predefined appointments
                  </Button>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="chapter">Chapter</Label>
              <Select 
                value={formData.chapter} 
                onValueChange={(value) => handleFormChange('chapter', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select chapter" />
                </SelectTrigger>
                <SelectContent className="bg-white">
                  {chapters.map(chapter => (
                    <SelectItem key={chapter} value={chapter}>{chapter}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Assigned Projects</Label>
              <div className="border rounded-md p-3 max-h-[200px] overflow-y-auto space-y-2">
                {projects.length === 0 ? (
                  <p className="text-sm text-gray-500">No projects available</p>
                ) : (
                  projects.map(project => (
                    <label key={project.id} className="flex items-center gap-2 cursor-pointer hover:bg-gray-50 p-2 rounded">
                      <input
                        type="checkbox"
                        checked={selectedProjects.includes(project.id)}
                        onChange={() => toggleProject(project.id)}
                        className="rounded"
                      />
                      <span className="text-sm">{project.name}</span>
                    </label>
                  ))
                )}
              </div>
            </div>

            {error && (
              <div className="text-sm text-red-600 bg-red-50 p-3 rounded">
                {error}
              </div>
            )}
          </form>
        </div>

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isSubmitting}
          >
            {isSubmitting ? "Saving..." : "Save Changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default EditNominalRollModal;
