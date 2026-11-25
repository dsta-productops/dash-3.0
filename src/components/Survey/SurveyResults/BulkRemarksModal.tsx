
// @ts-nocheck

import React, { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface BulkRemarksModalProps {
  isOpen: boolean;
  onClose: () => void;
  results: any[];
  onRemarksUpdate: (responseId: string, remarks: string) => void;
}

const BulkRemarksModal: React.FC<BulkRemarksModalProps> = ({
  isOpen,
  onClose,
  results,
  onRemarksUpdate
}) => {
  const [remarksData, setRemarksData] = useState<{[key: string]: string}>({});
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isOpen && results) {
      console.log("Initializing modal with results:", results);
      const initialRemarks: {[key: string]: string} = {};
      results.forEach(result => {
        initialRemarks[result.id] = result.remarks || "";
        console.log(`Response ${result.id} has remarks: "${result.remarks}"`);
      });
      setRemarksData(initialRemarks);
    }
  }, [isOpen, results]);

  const handleRemarksChange = (responseId: string, value: string) => {
    setRemarksData(prev => ({
      ...prev,
      [responseId]: value
    }));
  };

  const handleSave = async () => {
    setIsLoading(true);
    console.log("Saving remarks data:", remarksData);
    
    try {
      let hasErrors = false;
      
      for (const [responseId, remarks] of Object.entries(remarksData)) {
        const trimmedRemarks = remarks.trim();
        console.log(`Updating response ${responseId} with remarks: "${trimmedRemarks}"`);
        
        const { data, error } = await supabase
          .from('survey_responses')
          .update({ 
            remarks: trimmedRemarks === "" ? null : trimmedRemarks 
          })
          .eq('id', responseId)
          .select('id, remarks');

        if (error) {
          console.error(`Error updating response ${responseId}:`, error);
          hasErrors = true;
          break;
        } else {
          console.log(`Successfully updated response ${responseId}:`, data);
          // Update parent state immediately
          onRemarksUpdate(responseId, trimmedRemarks);
        }
      }

      if (!hasErrors) {
        toast.success("All remarks saved successfully");
        onClose();
      } else {
        toast.error("Failed to save some remarks. Please try again.");
      }
    } catch (error) {
      console.error("Error saving remarks:", error);
      toast.error("Failed to save remarks. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    // Reset to original values
    if (results) {
      const originalRemarks: {[key: string]: string} = {};
      results.forEach(result => {
        originalRemarks[result.id] = result.remarks || "";
      });
      setRemarksData(originalRemarks);
    }
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add/Edit Remarks</DialogTitle>
        </DialogHeader>
        
        <div className="py-4">
          <div className="border rounded-lg overflow-hidden">
            {/* Table Header */}
            <div className="bg-gray-50 border-b flex">
              <div className="w-16 p-3 font-medium text-sm">S/N</div>
              <div className="flex-1 p-3 font-medium text-sm">Remarks</div>
            </div>
            
            {/* Table Content */}
            <div className="max-h-96 overflow-y-auto">
              {results && results.map((result, index) => (
                <div key={result.id} className="border-b last:border-b-0 flex items-start">
                  <div className="w-16 p-3 text-sm flex items-center">
                    {index + 1}
                  </div>
                  <div className="flex-1 p-3">
                    <Textarea
                      value={remarksData[result.id] || ""}
                      onChange={(e) => handleRemarksChange(result.id, e.target.value)}
                      placeholder="Enter remark"
                      maxLength={100}
                      className="resize-none border-gray-300 text-sm h-10 min-h-10"
                      style={{ height: '40px', lineHeight: '20px' }}
                    />
                    <div className="text-right text-xs text-gray-500 mt-1">
                      {(remarksData[result.id] || "").length}/100 characters
                    </div>
                  </div>
                </div>
              ))}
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

export default BulkRemarksModal;
