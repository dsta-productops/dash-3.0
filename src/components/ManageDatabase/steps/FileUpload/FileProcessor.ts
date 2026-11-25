
import { validateCSVData, processCSVData } from "@/services/templateService";
import * as XLSX from "xlsx";
import { useToast } from "@/hooks/use-toast";

export interface ValidationResults {
  totalRecords: number;
  validRecords: number;
  hasErrors: boolean;
  errorMessages?: string[];
  fileContent?: string;
  responses?: any[];
}

export const useFileProcessor = () => {
  const { toast } = useToast();

  const processFile = (
    file: File, 
    testingType: 'prototype' | 'system',
    onSuccess: (fileName: string, results: ValidationResults) => void,
    expectedAdditionalQuestions?: { metrics: string }[]
  ) => {
    // Check file extension
    const fileExtension = file.name.split('.').pop()?.toLowerCase();
    
    if (fileExtension !== 'csv' && fileExtension !== 'xlsx' && fileExtension !== 'xls') {
      toast({
        title: "Invalid file format",
        description: "Please upload only .csv or .xlsx files",
        variant: "destructive"
      });
      return;
    }
    
    if (fileExtension === 'csv') {
      processCSVFile(file, testingType, onSuccess, expectedAdditionalQuestions);
    } else if (fileExtension === 'xlsx' || fileExtension === 'xls') {
      processExcelFile(file, testingType, onSuccess, expectedAdditionalQuestions);
    }
  };

  const processCSVFile = (
    file: File, 
    testingType: 'prototype' | 'system',
    onSuccess: (fileName: string, results: ValidationResults) => void,
    expectedAdditionalQuestions?: { metrics: string }[]
  ) => {
    const reader = new FileReader();
    
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        console.log("CSV file content:", content.substring(0, 200) + "..."); // Log start of file for debugging
        
        // Use the validation function
        const validationResults = validateCSVData(content, testingType, expectedAdditionalQuestions);
        
        // Process the content to extract individual responses
        const processedData = processCSVData(content, testingType, expectedAdditionalQuestions);
        
        // Save the file content and processed responses for the validation report
        onSuccess(file.name, {
          ...validationResults,
          fileContent: content,
          responses: processedData.responses || []
        });
        
        console.log("CSV file validation results:", validationResults);
        console.log("Processed responses:", processedData.responses);
      } catch (error) {
        console.error("Error validating CSV file:", error);
        
        // If validation fails, set a generic error
        onSuccess(file.name, {
          totalRecords: 0,
          validRecords: 0,
          hasErrors: true,
          errorMessages: ["Failed to validate CSV file. Please check the file format."],
          fileContent: ""
        });
      }
    };
    
    reader.onerror = () => {
      console.error("FileReader error:", reader.error);
      
      onSuccess(file.name, {
        totalRecords: 0,
        validRecords: 0,
        hasErrors: true,
        errorMessages: ["Error reading CSV file. Please try again."],
        fileContent: ""
      });
    };
    
    reader.readAsText(file);
  };

  const processExcelFile = (
    file: File, 
    testingType: 'prototype' | 'system',
    onSuccess: (fileName: string, results: ValidationResults) => void,
    expectedAdditionalQuestions?: { metrics: string }[]
  ) => {
    const reader = new FileReader();
    
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        if (!data) throw new Error("Failed to read Excel file");
        
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        
        // Convert Excel to CSV format
        const csvContent = XLSX.utils.sheet_to_csv(worksheet);
        console.log("Converted Excel content:", csvContent.substring(0, 200) + "..."); // Log start of file for debugging
        
        // Validate the converted CSV content
        const validationResults = validateCSVData(csvContent, testingType, expectedAdditionalQuestions);
        
        // Process the content to extract individual responses
        const processedData = processCSVData(csvContent, testingType, expectedAdditionalQuestions);
        
        // Save the file content and processed responses for the validation report
        onSuccess(file.name, {
          ...validationResults,
          fileContent: csvContent,
          responses: processedData.responses || []
        });
        
        console.log("Excel file validation results:", validationResults);
        console.log("Processed responses:", processedData.responses);
      } catch (error) {
        console.error("Error validating Excel file:", error);
        
        // If validation fails, set a generic error
        onSuccess(file.name, {
          totalRecords: 0,
          validRecords: 0,
          hasErrors: true,
          errorMessages: ["Failed to validate Excel file. Please check the file format."],
          fileContent: ""
        });
      }
    };
    
    reader.onerror = () => {
      console.error("FileReader error:", reader.error);
      
      onSuccess(file.name, {
        totalRecords: 0,
        validRecords: 0,
        hasErrors: true,
        errorMessages: ["Error reading Excel file. Please try again."],
        fileContent: ""
      });
    };
    
    reader.readAsArrayBuffer(file);
  };

  return { processFile };
};
