// @ts-nocheck

import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { Calendar as CalendarIcon } from "lucide-react";
import { cn } from "@/lib/utils";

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

interface EditSurveyModalProps {
  isOpen: boolean;
  onClose: () => void;
  survey: Survey | null;
  onSurveyUpdated?: () => void;
  isManuallyUploaded?: boolean;
}

const MAX_REMARKS_LENGTH = 200;

const EditSurveyModal: React.FC<EditSurveyModalProps> = ({
  isOpen,
  onClose,
  survey,
  onSurveyUpdated,
  isManuallyUploaded = false
}) => {
  const [startDate, setStartDate] = useState<Date | undefined>();
  const [endDate, setEndDate] = useState<Date | undefined>();
  const [remarks, setRemarks] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  React.useEffect(() => {
    if (survey) {
      setStartDate(new Date(survey.start_date));
      setEndDate(new Date(survey.end_date));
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
    if (!survey || !startDate || !endDate) return;

    setIsLoading(true);
    try {
      const { error } = await supabase
        .from('surveys')
        .update({
          start_date: startDate.toISOString(),
          end_date: endDate.toISOString(),
          remarks: remarks
        })
        .eq('id', survey.id);

      if (error) throw error;

      toast({
        title: 'Success',
        description: 'Survey updated successfully.'
      });

      if (onSurveyUpdated) {
        onSurveyUpdated();
      }
      onClose();
    } catch (error) {
      console.error('Error updating survey:', error);
      toast({
        title: 'Error',
        description: 'Failed to update survey. Please try again.',
        variant: 'destructive'
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    setStartDate(undefined);
    setEndDate(undefined);
    setRemarks("");
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Edit Session Info</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="project-name">Project</Label>
            <Input
              id="project-name"
              value={survey?.project_name || ""}
              disabled
              className="bg-gray-50"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="start-date">Start Date</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    "w-full justify-start text-left font-normal",
                    !startDate && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {startDate ? format(startDate, "LLL dd, y") : <span>Pick start date</span>}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={startDate}
                  onSelect={setStartDate}
                  initialFocus
                  className="p-3 pointer-events-auto"
                />
              </PopoverContent>
            </Popover>
          </div>

          <div className="space-y-2">
            <Label htmlFor="end-date">End Date</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    "w-full justify-start text-left font-normal",
                    !endDate && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {endDate ? format(endDate, "LLL dd, y") : <span>Pick end date</span>}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={endDate}
                  onSelect={setEndDate}
                  initialFocus
                  className="p-3 pointer-events-auto"
                />
              </PopoverContent>
            </Popover>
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
                rows={3}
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
            disabled={isLoading || !startDate || !endDate}
          >
            {isLoading ? 'Saving...' : 'Save Changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default EditSurveyModal;