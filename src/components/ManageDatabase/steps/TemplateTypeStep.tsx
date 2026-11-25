
// @ts-nocheck

import React, { useEffect, useState } from "react";
import { FileDown, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { downloadTestResultsTemplate } from "@/services/templateService";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface AdditionalQuestion {
  id: string;
  metrics: string;
  scale: number | null;
  type: string;
  metric_type: string;
  text: string;
}

interface TemplateTypeStepProps {
  testingType: 'prototype' | 'system';
  setTestingType: (type: 'prototype' | 'system') => void;
  selectedAdditionalQuestions: AdditionalQuestion[];
  setSelectedAdditionalQuestions: (questions: AdditionalQuestion[]) => void;
  isBaseline: boolean;
  setIsBaseline: (value: boolean) => void;
}

const TemplateTypeStep: React.FC<TemplateTypeStepProps> = ({
  testingType,
  setTestingType,
  selectedAdditionalQuestions,
  setSelectedAdditionalQuestions,
  isBaseline,
  setIsBaseline
}) => {
  const { toast } = useToast();
  const [availableQuestions, setAvailableQuestions] = useState<AdditionalQuestion[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const fetchQuestions = async () => {
      const { data, error } = await supabase
        .from('custom_question_templates')
        .select('id, metrics, scale, type, metric_type, text')
        .order('metrics', { ascending: true });

      if (!error && data) {
        setAvailableQuestions(data);
      }
    };
    fetchQuestions();
  }, []);

  const filteredQuestions = availableQuestions.filter(q =>
    q.metrics.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const toggleQuestion = (question: AdditionalQuestion) => {
    const isSelected = selectedAdditionalQuestions.some(q => q.id === question.id);
    if (isSelected) {
      setSelectedAdditionalQuestions(selectedAdditionalQuestions.filter(q => q.id !== question.id));
    } else {
      setSelectedAdditionalQuestions([...selectedAdditionalQuestions, question]);
    }
  };

  const handleCsvDownload = () => {
    downloadTestResultsTemplate(testingType, selectedAdditionalQuestions);
    
    toast({
      title: "CSV Template Downloaded",
      description: "The CSV template has been downloaded to your device.",
    });
  };

  return (
    <div className="text-base">
      {/* Baseline Testing Toggle */}
      <div className="flex items-center justify-between mb-4 p-3 border border-gray-200 rounded-lg bg-gray-50">
        <div>
          <Label htmlFor="baseline-toggle" className="text-sm font-medium text-gray-700">Baseline Testing</Label>
          <p className="text-xs text-gray-500 mt-0.5">
            For benchmarking only. Results are not included in any metric calculations.
          </p>
        </div>
        <Switch
          id="baseline-toggle"
          checked={isBaseline}
          onCheckedChange={(checked) => {
            setIsBaseline(checked);
            if (checked) {
              setTestingType('system');
            }
          }}
        />
      </div>

      <RadioGroup 
        value={testingType} 
        onValueChange={(value) => setTestingType(value as 'prototype' | 'system')}
        className="flex flex-col space-y-2 mb-4"
      >
        {!isBaseline && (
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="prototype" id="prototype" />
            <Label htmlFor="prototype">Prototype Testing</Label>
          </div>
        )}
        <div className="flex items-center space-x-2">
          <RadioGroupItem value="system" id="system" />
          <Label htmlFor="system">System Testing</Label>
        </div>
      </RadioGroup>

      {/* Additional Questions Selection */}
      {availableQuestions.length > 0 && (
        <div className="mb-4">
          <Label className="text-sm font-medium text-gray-700 mb-2 block">
            Additional Questions (Optional)
          </Label>
          <p className="text-xs text-gray-500 mb-2">
            Select custom questions to include as extra columns in the template.
          </p>
          <div className="relative mb-2">
            <Search className="absolute left-2 top-2.5 h-3.5 w-3.5 text-gray-400" />
            <Input
              placeholder="Search questions..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 h-8 text-sm"
            />
          </div>
          <ScrollArea className="h-36 border border-gray-200 rounded-md p-2">
            {filteredQuestions.length === 0 ? (
              <p className="text-xs text-gray-400 text-center py-4">No questions found</p>
            ) : (
              filteredQuestions.map((question) => {
                const isSelected = selectedAdditionalQuestions.some(q => q.id === question.id);
                return (
                  <div
                    key={question.id}
                    className="flex items-start space-x-2 py-1.5 px-1 hover:bg-gray-50 rounded cursor-pointer"
                    onClick={() => toggleQuestion(question)}
                  >
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => toggleQuestion(question)}
                      className="h-3.5 w-3.5 mt-0.5"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1">
                        <span className="text-sm text-gray-700 font-medium">{question.metrics}</span>
                        {question.scale && (
                          <span className="text-xs text-gray-400">(1-{question.scale})</span>
                        )}
                      </div>
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <p className="text-xs text-gray-500 truncate cursor-help">{question.text}</p>
                          </TooltipTrigger>
                          <TooltipContent side="right" className="max-w-xs">
                            <p className="text-sm">{question.text}</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </div>
                  </div>
                );
              })
            )}
          </ScrollArea>
          {selectedAdditionalQuestions.length > 0 && (
            <p className="text-xs text-gray-500 mt-1">
              {selectedAdditionalQuestions.length} question(s) selected
            </p>
          )}
        </div>
      )}
      
      <Button 
        variant="outline" 
        className="border-gray-300"
        onClick={handleCsvDownload}
      >
        <FileDown className="mr-2 h-4 w-4" />
        Download Template
      </Button>
    </div>
  );
};

export default TemplateTypeStep;
