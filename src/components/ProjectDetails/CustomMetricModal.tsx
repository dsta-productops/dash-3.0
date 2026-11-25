
// @ts-nocheck

import React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { useForm } from "react-hook-form";

interface FormValues {
  category: string;
  value: string;
  validated?: boolean;
  lastValidatedDate?: Date;
}

interface CustomMetricModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (category: string, value: string, testing_type: 'prototype' | 'system' | 'all', validated?: boolean, lastValidatedDate?: Date) => void;
  initialCategory?: string;
  initialValue?: string;
  initialValidated?: boolean;
  initialLastValidatedDate?: Date;
  currentTestingType: 'prototype' | 'system' | 'all';
  metricType?: 'usability' | 'desirability' | 'ops_impact';
}

const metricTypeOptions = [
  { value: 'Reduction in Task Completion Time', label: 'Reduction in Task Completion Time' },
  { value: 'Reduction in Ops Effort', label: 'Reduction in Ops Effort' },
  { value: 'Reduction in Manpower Requirement', label: 'Reduction in Manpower Requirement' },
  { value: 'Others', label: 'Others' }
];

const getValueHelpText = (selectedType: string) => {
  switch (selectedType) {
    case 'Reduction in Task Completion Time':
      return (
        <div className="text-sm text-gray-600 mb-2">
          <p>• Aggregate the values in the corresponding KRs in the OKR tab</p>
          <p>• Unit: Minutes / Hours / Days</p>
          <p>• Example: 8 hours saved/week</p>
        </div>
      );
    case 'Reduction in Ops Effort':
      return (
        <div className="text-sm text-gray-600 mb-2">
          <p>• Aggregate the values in the corresponding KRs in the OKR tab</p>
          <p>• Unit: Number of steps / Number of clicks / Manual checks removed</p>
          <p>• Example: 50 clicks removed/task</p>
        </div>
      );
    case 'Reduction in Manpower Requirement':
      return (
        <div className="text-sm text-gray-600 mb-2">
          <p>• Aggregate the values in the corresponding KRs in the OKR tab</p>
          <p>• Unit: Headcount / Roles</p>
          <p>• Example: 1.5 headcount saved</p>
        </div>
      );
    default:
      return null;
  }
};

const CustomMetricModal: React.FC<CustomMetricModalProps> = ({
  open,
  onClose,
  onSubmit,
  initialCategory = '',
  initialValue = '',
  initialValidated = false,
  initialLastValidatedDate,
  currentTestingType,
  metricType
}) => {
  const form = useForm<FormValues>({
    defaultValues: {
      category: initialCategory,
      value: initialValue,
      validated: initialValidated,
      lastValidatedDate: initialLastValidatedDate
    }
  });

  const [validated, setValidated] = React.useState(initialValidated);
  const [lastValidatedDate, setLastValidatedDate] = React.useState<Date | undefined>(initialLastValidatedDate);
  const [validationError, setValidationError] = React.useState<string>('');
  const [metricType_local, setMetricType_local] = React.useState(initialCategory && ['Reduction in Task Completion Time', 'Reduction in Ops Effort', 'Reduction in Manpower Requirement'].includes(initialCategory) ? initialCategory : initialCategory ? 'Others' : '');
  const [customCategory, setCustomCategory] = React.useState(initialCategory && !['Reduction in Task Completion Time', 'Reduction in Ops Effort', 'Reduction in Manpower Requirement'].includes(initialCategory) ? initialCategory : '');

  React.useEffect(() => {
    if (open) {
      form.reset({
        category: initialCategory,
        value: initialValue,
        validated: initialValidated,
        lastValidatedDate: initialLastValidatedDate
      });
      setValidated(initialValidated);
      setLastValidatedDate(initialLastValidatedDate);
      setValidationError('');
      
      // Set metric type based on initial category
      if (initialCategory && ['Reduction in Task Completion Time', 'Reduction in Ops Effort', 'Reduction in Manpower Requirement'].includes(initialCategory)) {
        setMetricType_local(initialCategory);
        setCustomCategory('');
      } else if (initialCategory) {
        setMetricType_local('Others');
        setCustomCategory(initialCategory);
      } else {
        setMetricType_local('');
        setCustomCategory('');
      }
    }
  }, [open, initialCategory, initialValue, initialValidated, initialLastValidatedDate, form]);

  const handleMetricTypeChange = (value: string) => {
    setMetricType_local(value);
    if (value === 'Others') {
      form.setValue('category', customCategory);
    } else {
      form.setValue('category', value);
      setCustomCategory('');
    }
  };

  const handleCustomCategoryChange = (value: string) => {
    setCustomCategory(value);
    if (metricType_local === 'Others') {
      form.setValue('category', value);
    }
  };

  const handleSubmit = (data: FormValues) => {
    // For ops impact metrics, use the custom logic; for others, use data.category directly
    const finalCategory = isOpsImpactMetric 
      ? (metricType_local === 'Others' ? customCategory : metricType_local)
      : data.category;
      
    if (finalCategory && data.value) {
      // For ops impact metrics, validate that if validated is true, lastValidatedDate is required
      if (metricType === 'ops_impact' && validated && !lastValidatedDate) {
        setValidationError('Last Validated Date is required when metric is marked as validated');
        return;
      }
      
      setValidationError('');
      onSubmit(finalCategory, data.value, currentTestingType, validated, lastValidatedDate);
      onClose();
    }
  };

  const handleValidatedChange = (checked: boolean) => {
    setValidated(checked);
    if (!checked) {
      setLastValidatedDate(undefined);
    }
    setValidationError('');
  };

  const isOpsImpactMetric = metricType === 'ops_impact';

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-[calc(100vw-32px)] sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>
            {isOpsImpactMetric ? 'Add Ops Impact Metric' : 'Add New Metric'}
          </DialogTitle>
        </DialogHeader>
        
        <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
          {isOpsImpactMetric ? (
            <>
              <div className="space-y-2">
                <Label>Metric Name <span className="text-red-500">*</span></Label>
                <Select value={metricType_local} onValueChange={handleMetricTypeChange} required>
                  <SelectTrigger>
                    <SelectValue placeholder="Select metric" />
                  </SelectTrigger>
                  <SelectContent>
                    {metricTypeOptions.map(option => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {metricType_local === 'Others' && (
                <div className="space-y-2">
                  <Label htmlFor="customCategory">Custom Metric Name <span className="text-red-500">*</span></Label>
                  <Input 
                    id="customCategory" 
                    value={customCategory} 
                    onChange={(e) => handleCustomCategoryChange(e.target.value)} 
                    placeholder="Enter custom metric name" 
                    required 
                  />
                </div>
              )}
            </>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="category">Metric Name</Label>
              <Input 
                id="category" 
                placeholder="Metric name" 
                {...form.register("category")} 
                required 
                autoFocus 
              />
            </div>
          )}
          
          <div className="space-y-2">
            <Label htmlFor="value">Value</Label>
            {isOpsImpactMetric && getValueHelpText(metricType_local)}
            <Input 
              id="value" 
              placeholder="Value" 
              {...form.register("value")} 
              required 
            />
          </div>

          {isOpsImpactMetric && (
            <>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="validated"
                  checked={validated}
                  onCheckedChange={handleValidatedChange}
                />
                <Label htmlFor="validated">
                  Validated
                </Label>
              </div>

              <div className="space-y-2">
                <Label>
                  Last Validated Date {validated && <span className="text-red-500">*</span>}
                </Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-full justify-start text-left font-normal",
                        !lastValidatedDate && "text-muted-foreground",
                        validated && !lastValidatedDate && "border-red-500"
                      )}
                      disabled={!validated}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {lastValidatedDate ? format(lastValidatedDate, "PPP") : <span>Pick a date</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={lastValidatedDate}
                      onSelect={(date) => {
                        setLastValidatedDate(date);
                        setValidationError('');
                      }}
                      initialFocus
                      className="p-3 pointer-events-auto"
                    />
                  </PopoverContent>
                </Popover>
                {validationError && (
                  <p className="text-sm text-red-500">{validationError}</p>
                )}
              </div>
            </>
          )}
          
          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default CustomMetricModal;
