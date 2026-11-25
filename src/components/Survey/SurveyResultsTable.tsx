// @ts-nocheck

import React, { useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Edit, Check, X } from "lucide-react";
import { toast } from "sonner";
import { updateSurveyResponseRemark } from "@/utils/survey/remarkOperations";

interface SurveyResultsTableProps {
  results: any[];
  chartData: any[];
  surveyStartDate?: string;
  onRemarksUpdate?: (responseId: string, remarks: string) => void;
  onRemarksRollback?: (responseId: string, originalRemarks: string | null) => void;
  testingType?: "prototype" | "system" | "non-digital" | "baseline";
}

const getDisplayDate = (response: any) => {
  const dateValue = response.created_at || response.date || response.timestamp;
  if (!dateValue) return 'N/A';
  
  try {
    return new Date(dateValue).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  } catch (error) {
    return 'N/A';
  }
};

// Helper function to convert full question text to short names like test session cards
const getShortQuestionName = (questionText: string): string => {
  if (!questionText) return 'Question';
  
  const text = questionText.toLowerCase();
  
  // Map question patterns to short names
  if (text.includes('need') || text.includes('requirement')) return 'User Needs';
  if (text.includes('easy') || text.includes('ease') || text.includes('usab')) return 'Ease of Use';
  if (text.includes('look') && text.includes('feel')) return 'Look & Feel';
  if (text.includes('performance') || text.includes('speed') || text.includes('fast')) return 'Performance';
  if (text.includes('navigation') || text.includes('navigate')) return 'Navigation';
  if (text.includes('nps') || text.includes('recommend')) return 'NPS';
  if (text.includes('satisfaction') || text.includes('satisfied')) return 'Satisfaction';
  if (text.includes('design') || text.includes('visual')) return 'Design';
  if (text.includes('content') || text.includes('information')) return 'Content';
  if (text.includes('accessibility') || text.includes('accessible')) return 'Accessibility';
  
  // If no pattern matches, use first few words or fallback
  const words = questionText.split(' ').slice(0, 2);
  return words.join(' ') || 'Question';
};

const SurveyResultsTable: React.FC<SurveyResultsTableProps> = ({
  results,
  chartData,
  surveyStartDate,
  onRemarksUpdate,
  onRemarksRollback,
  testingType = "system"
}) => {
  const [editingRemarks, setEditingRemarks] = useState<{
    [key: string]: boolean;
  }>({});
  const [remarkValues, setRemarkValues] = useState<{
    [key: string]: string;
  }>({});
  const [saving, setSaving] = useState<{
    [key: string]: boolean;
  }>({});
  React.useEffect(() => {
    console.log("📋 SurveyResultsTable - Initializing with results:", results.length);

    // Initialize ONLY from the remarks database field - NEVER from feedback
    const initialRemarks: {
      [key: string]: string;
    } = {};
    results.forEach((response, index) => {
      // Only use the team_remarks column value, properly handle null/undefined
      const remarkValue = response.team_remarks && typeof response.team_remarks === 'string' && response.team_remarks.trim() !== '' ? response.team_remarks.trim() : '';
      initialRemarks[response.id] = remarkValue;
      console.log(`📝 Response ${index + 1} (${response.id}): DB team_remarks="${response.team_remarks}" -> UI value="${remarkValue}"`);
    });
    setRemarkValues(initialRemarks);
  }, [results]);
  const handleEditClick = (responseId: string) => {
    console.log(`✏️ Starting edit for response ${responseId}`);
    setEditingRemarks(prev => ({
      ...prev,
      [responseId]: true
    }));
  };
  const handleCancelEdit = (responseId: string) => {
    console.log(`❌ Canceling edit for response ${responseId}`);
    // Reset to original database value only
    const originalResponse = results.find(r => r.id === responseId);
    const resetValue = originalResponse?.team_remarks && typeof originalResponse.team_remarks === 'string' && originalResponse.team_remarks.trim() !== '' ? originalResponse.team_remarks.trim() : '';
    setRemarkValues(prev => ({
      ...prev,
      [responseId]: resetValue
    }));
    setEditingRemarks(prev => ({
      ...prev,
      [responseId]: false
    }));
  };
  const handleSaveRemark = async (responseId: string) => {
    const newRemark = remarkValues[responseId] || '';
    const originalResponse = results.find(r => r.id === responseId);
    const originalRemark = originalResponse?.team_remarks;
    console.log(`💾 SAVE ATTEMPT - Response ID: ${responseId}, New Remark: "${newRemark}"`);
    console.log(`💾 Original Remark: "${originalRemark}"`);
    setSaving(prev => ({
      ...prev,
      [responseId]: true
    }));

    // Optimistically update parent state immediately
    if (onRemarksUpdate) {
      console.log(`💾 Optimistic update - calling onRemarksUpdate...`);
      onRemarksUpdate(responseId, newRemark);
    }
    try {
      console.log(`💾 Calling updateSurveyResponseRemark...`);
      const {
        success,
        error
      } = await updateSurveyResponseRemark(responseId, newRemark);
      console.log(`💾 API Response - Success: ${success}, Error:`, error);
      if (!success) {
        console.error('❌ Save failed - rolling back changes:', error);

        // Rollback optimistic update
        if (onRemarksRollback) {
          console.log(`💾 Calling rollback function...`);
          onRemarksRollback(responseId, originalRemark);
        }

        // Rollback local state
        const rollbackValue = originalRemark && typeof originalRemark === 'string' && originalRemark.trim() !== '' ? originalRemark.trim() : '';
        setRemarkValues(prev => ({
          ...prev,
          [responseId]: rollbackValue
        }));
        toast.error(`Failed to save remark: ${error?.message || 'Unknown error'}`);
        return;
      }
      console.log('✅ Save successful - no rollback needed');

      // Exit edit mode
      setEditingRemarks(prev => ({
        ...prev,
        [responseId]: false
      }));
      toast.success('Remark saved successfully');
    } catch (error) {
      console.error('❌ Unexpected error saving remark - rolling back:', error);

      // Rollback optimistic update
      if (onRemarksRollback) {
        console.log(`💾 Calling rollback function after unexpected error...`);
        onRemarksRollback(responseId, originalRemark);
      }

      // Rollback local state
      const rollbackValue = originalRemark && typeof originalRemark === 'string' && originalRemark.trim() !== '' ? originalRemark.trim() : '';
      setRemarkValues(prev => ({
        ...prev,
        [responseId]: rollbackValue
      }));
      toast.error('Failed to save remark');
    } finally {
      setSaving(prev => ({
        ...prev,
        [responseId]: false
      }));
    }
  };
  const handleRemarkChange = (responseId: string, value: string) => {
    setRemarkValues(prev => ({
      ...prev,
      [responseId]: value
    }));
  };
  
  const isNonDigital = testingType === "non-digital";
  
  const getDisplayDate = (response: any) => {
    // Use survey start date if available (for manually uploaded surveys)
    // Otherwise use the response's created_at date
    if (surveyStartDate) {
      return new Date(surveyStartDate).toLocaleDateString();
    }
    return new Date(response.created_at).toLocaleDateString();
  };
  return (
    <div className="space-y-4">
      {/* Fixed height container with sticky header and horizontal + vertical scroll */}
      <div className="border rounded-lg overflow-hidden">
        <div 
          className="h-[600px] overflow-auto w-full bg-gray-50" 
          style={{ 
            scrollbarWidth: 'thin',
            scrollbarGutter: 'stable'
          }}
        >
          <Table className="relative min-w-full" style={{ tableLayout: 'auto' }}>
            <TableHeader className="sticky top-0 z-30 bg-gray-200 shadow-sm">
              <TableRow className="bg-gray-200">
                <TableHead className="w-[50px] bg-gray-200 font-semibold sticky left-0 z-40 border-r">S/N</TableHead>
                <TableHead className="font-semibold w-[100px] bg-gray-200 sticky left-[50px] z-40 border-r">Date</TableHead>
                {/* Hide standard question columns for non-digital projects */}
                {!isNonDigital && chartData.map(q => 
                  <TableHead key={q.questionKey} className="text-left bg-gray-200 font-semibold py-[8px] min-w-[80px] border-r whitespace-nowrap">
                    {getShortQuestionName(q.question)}
                  </TableHead>
                )}
                {/* CSAT column for non-digital projects */}
                {isNonDigital && (
                  <TableHead className="text-left bg-gray-200 font-semibold py-[8px] min-w-[80px] border-r whitespace-nowrap">
                    CSAT
                  </TableHead>
                )}
                {/* Additional Questions Headers */}
                {results.length > 0 && results[0].additionalQuestions && 
                  results[0].additionalQuestions.map((question: any, index: number) => (
                    <TableHead key={`additional-${index}`} className="text-left bg-gray-200 font-semibold py-[8px] min-w-[100px] border-r">
                      {question.type && question.type.startsWith('custom') && question.metrics ? 
                        question.metrics : 
                        getShortQuestionName(question.question || question.label || question.title || question.text || `Question ${index + 1}`)
                      }
                    </TableHead>
                  ))
                }
                <TableHead className="bg-gray-200 w-full"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {results.map((response, index) => <React.Fragment key={response.id}>
                  <TableRow className="bg-gray-50 h-12">
                    <TableCell className="text-[16px] font-normal text-[#121212] text-center sticky left-0 z-20 bg-gray-50">
                      {index + 1}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-[16px] font-normal text-[#121212] text-left sticky left-[50px] z-20 bg-gray-50">
                      {getDisplayDate(response)}
                    </TableCell>
                    {/* Hide standard question data for non-digital projects */}
                    {!isNonDigital && chartData.map(q => {
                      // Try to get the value using various possible keys
                      const getValue = (response: any, questionKey: string) => {
                        // First try the expected key
                        if (response.responses[questionKey] !== undefined) {
                          return response.responses[questionKey];
                        }
                        
                        // For standard questions, also try alternative forms
                        const responseKeys = Object.keys(response.responses);
                        
                        // Map common question patterns to their keys
                        if (questionKey === 'needs') {
                          const needsKey = responseKeys.find(key => 
                            key.toLowerCase().includes('need') || 
                            key.toLowerCase().includes('requirement')
                          );
                          if (needsKey) return response.responses[needsKey];
                        }
                        
                        if (questionKey === 'easeOfUse') {
                          const easeKey = responseKeys.find(key => 
                            key.toLowerCase().includes('ease') || 
                            key.toLowerCase().includes('easy')
                          );
                          if (easeKey) return response.responses[easeKey];
                        }
                        
                        if (questionKey === 'lookAndFeel') {
                          const lookKey = responseKeys.find(key => 
                            key.toLowerCase().includes('look') && key.toLowerCase().includes('feel')
                          );
                          if (lookKey) return response.responses[lookKey];
                        }
                        
                        if (questionKey === 'performance') {
                          const perfKey = responseKeys.find(key => 
                            key.toLowerCase().includes('performance') || 
                            key.toLowerCase().includes('speed')
                          );
                          if (perfKey) return response.responses[perfKey];
                        }
                        
                        return '-';
                      };
                      
                      return (
                        <TableCell key={q.questionKey} className="text-[16px] font-normal text-[#121212] text-left min-w-[80px]">
                          {getValue(response, q.questionKey)}
                        </TableCell>
                      );
                    })}
                    {/* CSAT data for non-digital projects */}
                    {isNonDigital && (
                      <TableCell className="text-[16px] font-normal text-[#121212] text-left min-w-[80px]">
                        {response.responses?.csat !== undefined && response.responses?.csat !== null ? response.responses.csat : '-'}
                      </TableCell>
                    )}
                     {/* Additional Questions Data - Fixed to display properly with reduced width */}
                     {response.additionalQuestions && 
                       response.additionalQuestions.map((question: any, qIndex: number) => {
                         // Try to get the value using various possible keys for additional questions
                         const getAdditionalValue = (response: any, question: any) => {
                           // First try the question ID
                           if (response.responses[question.id] !== undefined) {
                             return response.responses[question.id];
                           }
                           
                           // Then try the metric name if it exists
                           if (question.metrics && response.responses[question.metrics] !== undefined) {
                             return response.responses[question.metrics];
                           }
                           
                           // Then try the full question text as key
                           const questionText = question.question || question.label || question.title || question.text;
                           if (questionText && response.responses[questionText] !== undefined) {
                             return response.responses[questionText];
                           }
                           
                           return '-';
                         };
                         
                         return (
                           <TableCell key={`additional-data-${qIndex}`} className="text-[16px] font-normal text-[#121212] text-left min-w-[100px]">
                             {getAdditionalValue(response, question)}
                           </TableCell>
                         );
                       })
                     }
                    <TableCell></TableCell>
                  </TableRow>
                  
                  {/* Feedback Row - always show, display '-' if no feedback */}
                  <TableRow className="bg-gray-50 h-10">
                    <TableCell colSpan={2} className="text-[14px] font-semibold text-[#121212] text-right border-b sticky left-0 z-20 bg-gray-50">
                      Feedback
                    </TableCell>
                    <TableCell colSpan={(isNonDigital ? 1 : chartData.length) + (response.additionalQuestions ? response.additionalQuestions.length : 0) + 1} className="text-[14px] font-normal text-[#121212] text-left border-b">
                      {response.responses.feedback || '-'}
                    </TableCell>
                  </TableRow>
                  
                  {/* Remarks Row - completely separate editable field from database remarks column */}
                  <TableRow className="bg-white h-10">
                    <TableCell colSpan={2} className="text-[14px] font-semibold text-[#121212] text-right border-b sticky left-0 z-20 bg-white">
                      <div className="flex items-center gap-2 justify-end">
                        {!editingRemarks[response.id] ? (
                          <Button size="sm" variant="ghost" onClick={() => handleEditClick(response.id)} className="p-1 rounded-full hover:bg-gray-100 transition-colors">
                            <Edit className="w-3 h-3" />
                          </Button>
                        ) : (
                          <div className="flex items-center gap-2">
                            <Button size="sm" onClick={() => handleSaveRemark(response.id)} disabled={saving[response.id]} className="bg-transparent text-green-500 group-hover:text-green-600 hover:bg-gray-100 transition-colors rounded-full p-1">
                              {saving[response.id] ? <div className="w-3 h-3 border-2 border-green-500 border-t-transparent rounded-full animate-spin" /> : <Check className="w-3 h-3" />}
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => handleCancelEdit(response.id)} disabled={saving[response.id]} className="border-transparent text-red-500 rounded-full group-hover:text-red-600 hover:bg-gray-100 p-1">
                              <X className="w-3 h-3" />
                            </Button>
                          </div>
                        )}
                        <span>Remarks</span>
                      </div>
                    </TableCell>
                    <TableCell colSpan={(isNonDigital ? 1 : chartData.length) + (response.additionalQuestions ? response.additionalQuestions.length : 0) + 1} className="text-[14px] font-normal text-[#121212] text-left border-b">
                      {editingRemarks[response.id] ? (
                          <Input value={remarkValues[response.id] || ''} onChange={e => handleRemarkChange(response.id, e.target.value)} placeholder="Enter remarks..." className="w-full" disabled={saving[response.id]} />
                        ) : (
                          <span>
                            {remarkValues[response.id] || '-'}
                          </span>
                        )}
                    </TableCell>
                  </TableRow>
                  
                </React.Fragment>)}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
};
export default SurveyResultsTable;