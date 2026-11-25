
import React from "react";
import { useFileProcessor, ValidationResults } from "./FileUpload/FileProcessor";
import UploadArea from "./FileUpload/UploadArea";
import TestFormatInfo from "./FileUpload/TestFormatInfo";

interface FileUploadStepProps {
  setFileUploaded: (value: boolean) => void;
  setFileName: (name: string) => void;
  setValidationResults: (results: ValidationResults) => void;
  fileUploaded: boolean;
  fileName: string;
  testingType: 'prototype' | 'system';
  selectedAdditionalQuestions?: { metrics: string }[];
}

const FileUploadStep: React.FC<FileUploadStepProps> = ({
  setFileUploaded,
  setFileName,
  setValidationResults,
  fileUploaded,
  fileName,
  testingType,
  selectedAdditionalQuestions
}) => {
  const { processFile } = useFileProcessor();

  const handleFileDrop = (file: File) => {
    // Set the file as uploaded with the filename
    setFileUploaded(true);
    setFileName(file.name);
    
    // Process the file and validate it, passing expected additional questions
    processFile(file, testingType, (fileName, validationResults) => {
      setValidationResults(validationResults);
    }, selectedAdditionalQuestions);
  };

  return (
    <div className="text-base">
      <p className="text-gray-600 mb-4">
        Upload your {testingType === 'prototype' ? 'prototype' : 'system'} testing CSV or Excel file in the area below.
      </p>
      
      <TestFormatInfo testingType={testingType} />
      
      <UploadArea
        onFileDrop={handleFileDrop}
        fileUploaded={fileUploaded}
        fileName={fileName}
      />
    </div>
  );
};

export default FileUploadStep;
