// @ts-nocheck

import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface Survey {
  id: string;
  project_id: string;
  project_name: string;
  chapter_id: string;
  chapter_name: string;
  portfolio_id?: string;
  portfolio_name?: string;
  start_date: string;
  end_date: string;
  testing_type: string;
  remarks?: string;
  response_count?: number;
  created_at?: string;
}

interface EditRemarksModalProps {
  isOpen: boolean;
  onClose: () => void;
  survey: Survey | null;
  onSurveyUpdated?: () => void;
}

const MAX_REMARKS_LENGTH = 200;

const EditRemarksModal: React.FC<EditRemarksModalProps> = ({
  isOpen,
  onClose,
  survey,
  onSurveyUpdated
}) => {
  const [remarks, setRemarks] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  React.useEffect(() => {
    if (survey) {
      setRemarks(survey.remarks || "");
    }
  }, [survey]);

  const handleRemarksChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    if (value.length <= MAX_REMARKS_LENGTH) {
      setRemarks(value);
    }
  };

  const handleSave = async () => {
    if (!survey) return;

    setIsLoading(true);
    try {
      const trimmed = remarks.trim();
      const { data, error } = await supabase
        .from('surveys')
        .update({ remarks: trimmed === '' ? null : trimmed })
        .eq('id', survey.id)
        .select('id, remarks');

      if (error) throw error;

      if (!data || data.length === 0) {
        // RLS silently blocked the update (no rows returned)
        throw new Error("You don't have permission to edit remarks for this test session.");
      }

      toast({
        title: 'Success',
        description: 'Remarks updated successfully.'
      });

      if (onSurveyUpdated) {
        onSurveyUpdated();
      }
      onClose();
    } catch (error: any) {
      console.error('Error updating survey remarks:', error);
      toast({
        title: 'Error',
        description: error?.message || 'Failed to update remarks. Please try again.',
        variant: 'destructive'
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    setRemarks("");
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Edit Remarks</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="project-name">Project</Label>
            <div className="p-2 bg-gray-50 rounded-md text-sm">
              {survey?.project_name || ""}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="remarks">Remarks</Label>
            <div className="relative">
              <Textarea
                id="remarks"
                value={remarks}
                onChange={handleRemarksChange}
                placeholder="Enter any remarks for this survey..."
                maxLength={MAX_REMARKS_LENGTH}
                rows={4}
              />
              <div className="text-xs text-gray-500 text-right mt-1">
                {MAX_REMARKS_LENGTH - remarks.length} characters left
              </div>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={handleClose}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={isLoading}
          >
            {isLoading ? 'Saving...' : 'Save Changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default EditRemarksModal;