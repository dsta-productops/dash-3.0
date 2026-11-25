// @ts-nocheck
import React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, Plus, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { Objective, ObjectiveFormData, OkrStatus, ConfidenceLevel, TeamMember } from "@/services/okrService";
interface OKRModalProps {
  teamMembers: TeamMember[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formValues: ObjectiveFormData;
  isEditing: boolean;
  isProcessing: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onFormChange: (field: keyof ObjectiveFormData, value: any) => void;
  onKeyResultChange: (index: number, field: string, value: any) => void;
  onAddKeyResult: () => void;
  onRemoveKeyResult: (index: number) => void;
}
const objectiveTypeOptions = [{
  value: 'Reduction in Task Completion Time',
  label: 'Reduction in Task Completion Time'
}, {
  value: 'Reduction in Ops Effort',
  label: 'Reduction in Ops Effort'
}, {
  value: 'Reduction in Manpower Requirement',
  label: 'Reduction in Manpower Requirement'
}, {
  value: 'Others',
  label: 'Others'
}];
const getKeyResultHelpText = (objectiveType: string) => {
  switch (objectiveType) {
    case 'Reduction in Task Completion Time':
      return <div className="text-sm text-gray-600 mb-4 space-y-1">
          <p>• Identify the task or process improved and state only in very simple and general words. Do NOT describe the feature or include any sensitive terminologies.</p>
          <p>• Quantify the time saved per transaction, or per week/month.</p>
          <p>• Unit: Minutes / Hours / Days</p>
          <p>• Example:</p>
          <div className="ml-4 space-y-1">
            <p>• KR1: Reduced report generation time from 3 hours to 30 mins → 2.5 hrs saved/day</p>
            <p>• KR2: Cut downtime → 20 mins saved per instance</p>
          </div>
        </div>;
    case 'Reduction in Ops Effort':
      return <div className="text-sm text-gray-600 mb-4 space-y-1">
          <p>• Identify repetitive tasks, unnecessary steps, or clicks removed, and state only in very simple and general words. Do NOT describe the feature or include any sensitive terminologies.</p>
          <p>• Unit: Number of steps / Number of clicks / Manual checks removed</p>
          <p>• Example:</p>
          <div className="ml-4 space-y-1">
            <p>• KR1: Removed 8 clicks from approval workflow → 8 clicks saved/transaction</p>
            <p>• KR2: Auto-filled form fields → 3 steps removed per data entry</p>
          </div>
        </div>;
    case 'Reduction in Manpower Requirement':
      return <div className="text-sm text-gray-600 mb-4 space-y-1">
          <p>• Identify roles that can be removed, replaced, or combined, and state only in very simple and general words. Can be part-time savings that add up to a headcount. Do NOT describe the feature or include any sensitive terminologies.</p>
          
          <p>• Unit: Headcount / Roles</p>
          <p>• Example:</p>
          <div className="ml-4 space-y-1">
            <p>• KR1: Removed daily manual monitoring by 1 personnel→ 1 headcount saved</p>
            <p>• KR2: Consolidated 2 roles with new workflow → 0.5 headcount saved</p>
          </div>
        </div>;
    default:
      return null;
  }
};
const statusOptions: {
  value: OkrStatus;
  label: string;
}[] = [{
  value: 'on track',
  label: 'On Track'
}, {
  value: 'at risk',
  label: 'At Risk'
}, {
  value: 'paused',
  label: 'Paused'
}, {
  value: 'achieved',
  label: 'Achieved'
}, {
  value: 'dropped',
  label: 'Dropped'
}, {
  value: 'not met',
  label: 'Not Met'
}];
const confidenceOptions: {
  value: ConfidenceLevel;
  label: string;
}[] = [{
  value: 'high',
  label: 'High'
}, {
  value: 'medium',
  label: 'Medium'
}, {
  value: 'low',
  label: 'Low'
}];
export const OKRModal: React.FC<OKRModalProps> = ({
  teamMembers,
  open,
  onOpenChange,
  formValues,
  isEditing,
  isProcessing,
  onSubmit,
  onFormChange,
  onKeyResultChange,
  onAddKeyResult,
  onRemoveKeyResult
}) => {
  const [objectiveType, setObjectiveType] = React.useState<string>('');
  const [customTitle, setCustomTitle] = React.useState<string>('');
  React.useEffect(() => {
    if (open) {
      // Determine objective type based on existing title
      const existingTitle = formValues.title;
      if (objectiveTypeOptions.some(option => option.value === existingTitle && option.value !== 'Others')) {
        setObjectiveType(existingTitle);
        setCustomTitle('');
      } else if (existingTitle) {
        setObjectiveType('Others');
        setCustomTitle(existingTitle);
      } else {
        setObjectiveType('');
        setCustomTitle('');
      }
    }
  }, [open, formValues.title]);
  const handleObjectiveTypeChange = (value: string) => {
    setObjectiveType(value);
    if (value === 'Others') {
      onFormChange('title', customTitle);
    } else {
      onFormChange('title', value);
      setCustomTitle('');
    }
  };
  const handleCustomTitleChange = (value: string) => {
    setCustomTitle(value);
    if (objectiveType === 'Others') {
      onFormChange('title', value);
    }
  };
  return <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[80vh] sm:max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Edit Objective' : 'Add New Objective'}</DialogTitle>
        </DialogHeader>
        
        <div className="flex-1 overflow-y-auto pr-2 max-h-[calc(80vh-180px)] sm:max-h-[calc(90vh-180px)]">
          <form onSubmit={onSubmit} className="space-y-6">
          {/* Objective Type */}
          <div className="space-y-2">
            <Label>Objective <span className="text-red-500">*</span></Label>
            <Select value={objectiveType} onValueChange={handleObjectiveTypeChange} required>
              <SelectTrigger>
                <SelectValue placeholder="Select objective" />
              </SelectTrigger>
              <SelectContent>
                {objectiveTypeOptions.map(option => <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Custom Title - Only show when "Others" is selected */}
          {objectiveType === 'Others' && <div className="space-y-2">
              <Label htmlFor="customTitle">Custom Objective Title <span className="text-red-500">*</span></Label>
              <Input id="customTitle" value={customTitle} onChange={e => handleCustomTitleChange(e.target.value)} placeholder="Enter custom objective title" required />
            </div>}

          {/* Due Date */}
          <div className="space-y-2">
            <Label>Due Date <span className="text-red-500">*</span></Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !formValues.dueDate && "text-muted-foreground")}>
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {formValues.dueDate ? format(formValues.dueDate, "PPP") : <span>Pick a date</span>}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar mode="single" selected={formValues.dueDate || undefined} onSelect={date => onFormChange('dueDate', date)} initialFocus className="pointer-events-auto" />
              </PopoverContent>
            </Popover>
          </div>

          {/* Status */}
          <div className="space-y-2">
            <Label>Status <span className="text-red-500">*</span></Label>
            <Select value={formValues.status} onValueChange={(value: OkrStatus) => onFormChange('status', value)} required>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {statusOptions.map(option => <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Confidence */}
          <div className="space-y-2">
            <Label>Confidence Level <span className="text-red-500">*</span></Label>
            <Select value={formValues.confidence} onValueChange={(value: ConfidenceLevel) => onFormChange('confidence', value)} required>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {confidenceOptions.map(option => <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          
          {/* Owner */}
          <div className="space-y-2">
            <Label>Owner <span className="text-red-500">*</span></Label>
            <Select value={formValues.ownerId || 'none'} onValueChange={value => onFormChange('ownerId', value === 'none' ? null : value)} required>
              <SelectTrigger>
                <SelectValue placeholder="Select an owner" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                {teamMembers.map(member => <SelectItem key={member.id} value={member.id}>
                    {member.name}
                  </SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Key Results */}
          <div className="space-y-4">
            <Label>Key Results</Label>
            
            {/* Help text based on objective type */}
            {getKeyResultHelpText(objectiveType)}
            
            {formValues.key_results.map((keyResult, index) => <div key={index} className="space-y-3 p-4 border rounded-lg bg-gray-100 border-transparent">
                <div className="flex justify-between items-center">
                  <Label>Key Result {index + 1}</Label>
                  {formValues.key_results.length > 1 && <Button type="button" variant="ghost" size="sm" onClick={() => onRemoveKeyResult(index)} className="text-red-600">
                      <Trash2 className="h-4 w-4" />
                    </Button>}
                </div>
                
                <Input value={keyResult.title} onChange={e => onKeyResultChange(index, 'title', e.target.value)} placeholder="Enter key result" required />
                
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-sm">Status <span className="text-red-500">*</span></Label>
                    <Select value={keyResult.status} onValueChange={(value: OkrStatus) => onKeyResultChange(index, 'status', value)} required>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {statusOptions.map(option => <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div>
                    <Label className="text-sm">Confidence <span className="text-red-500">*</span></Label>
                    <Select value={keyResult.confidence} onValueChange={(value: ConfidenceLevel) => onKeyResultChange(index, 'confidence', value)} required>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {confidenceOptions.map(option => <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-sm">Owner <span className="text-red-500">*</span></Label>
                    <Select value={keyResult.ownerId || 'none'} onValueChange={value => onKeyResultChange(index, 'ownerId', value === 'none' ? null : value)} required>
                      <SelectTrigger>
                        <SelectValue placeholder="Select an owner" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">None</SelectItem>
                        {teamMembers.map(member => <SelectItem key={member.id} value={member.id}>
                            {member.name}
                          </SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div>
                    <Label className="text-sm">Due Date <span className="text-red-500">*</span></Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button type="button" variant="outline" className={cn("w-full justify-start text-left font-normal", !keyResult.dueDate && "text-muted-foreground")}>
                          <CalendarIcon className="mr-2 h-4 w-4 flex-shrink-0" />
                          <span className="truncate">
                            {keyResult.dueDate ? format(keyResult.dueDate, "PPP") : "Pick a date"}
                          </span>
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar mode="single" selected={keyResult.dueDate || undefined} onSelect={date => onKeyResultChange(index, 'dueDate', date)} initialFocus className="pointer-events-auto" />
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>
              </div>)}
            
            <Button type="button" variant="outline" size="sm" onClick={onAddKeyResult} className="w-full text-blue-600 bg-white font-normal text-sm hover:bg-gray-200 border-blue-600 hover:text-blue-600">
              <Plus className="h-4 w-4 mr-2" />
              Add Key Result
            </Button>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isProcessing}>
              {isProcessing ? 'Saving...' : isEditing ? 'Update' : 'Create'} Objective
            </Button>
          </DialogFooter>
          </form>
        </div>
      </DialogContent>
    </Dialog>;
};