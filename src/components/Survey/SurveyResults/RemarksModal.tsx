
// @ts-nocheck

import React, { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface RemarksModalProps {
  isOpen: boolean;
  onClose: () => void;
  responseId: string;
  serialNumber: number;
  currentRemarks: string;
  onRemarksUpdate: (responseId: string, remarks: string) => void;
}

const RemarksModal: React.FC<RemarksModalProps> = ({
  isOpen,
  onClose,
  responseId,
  serialNumber,
  currentRemarks,
  onRemarksUpdate
}) => {
  const [remarks, setRemarks] = useState(currentRemarks || "");
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    setRemarks(currentRemarks || "");
  }, [currentRemarks, isOpen]);

  const handleSave = async () => {
    setIsLoading(true);
    try {
      const { error } = await supabase
        .from('survey_responses')
        .update({ remarks: remarks.trim() || null })
        .eq('id', responseId);

      if (error) throw error;

      onRemarksUpdate(responseId, remarks.trim());
      toast({
        title: "Success",
        description: "Remarks saved successfully"
      });
      onClose();
    } catch (error) {
      console.error("Error saving remarks:", error);
      toast({
        title: "Error",
        description: "Failed to save remarks. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    setRemarks(currentRemarks || "");
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add/Edit Remarks - Response #{serialNumber}</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="remarks">Remarks (Max 200 characters)</Label>
            <Textarea
              id="remarks"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Enter your remarks for this response..."
              maxLength={200}
              rows={4}
              className="resize-none"
            />
            <div className="text-right text-sm text-gray-500">
              {remarks.length}/200 characters
            </div>
          </div>
        </div>

        <div className="flex justify-end space-x-2">
          <Button variant="outline" onClick={handleClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isLoading}>
            {isLoading ? "Saving..." : "Save"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default RemarksModal;
