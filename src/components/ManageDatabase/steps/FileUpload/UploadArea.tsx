
// @ts-nocheck

import React, { useState, useRef } from "react";
import { FileUp, HardDrive } from "lucide-react";

interface UploadAreaProps {
  onFileDrop: (file: File) => void;
  fileUploaded: boolean;
  fileName: string;
}

const UploadArea: React.FC<UploadAreaProps> = ({
  onFileDrop,
  fileUploaded,
  fileName,
}) => {
  const [dragActive, setDragActive] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onFileDrop(e.target.files[0]);
    }
  };

  const handleDrag = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      onFileDrop(e.dataTransfer.files[0]);
    }
  };

  const handleButtonClick = () => {
    inputRef.current?.click();
  };

  return (
    <div 
      className={`border border-dashed rounded-lg p-8 text-center cursor-pointer hover:bg-gray-50 transition-colors
        ${dragActive ? "border-blue-500 bg-blue-50" : "border-gray-300"}
        ${fileUploaded ? "border-green-500 bg-[#e2fde3]" : ""}`}
      onDragEnter={handleDrag}
      onDragLeave={handleDrag}
      onDragOver={handleDrag}
      onDrop={handleDrop}
      onClick={handleButtonClick}
    >
      <input 
        type="file" 
        accept=".csv,.xlsx,.xls" 
        className="hidden" 
        id="csv-upload" 
        ref={inputRef}
        onChange={handleFileChange}
      />
      
      {fileUploaded ? (
        <>
          <FileUp className="h-10 w-10 text-green-500 mx-auto mb-2" />
          <p className="font-medium text-gray-700">{fileName}</p>
          <p className="text-sm text-gray-500 mt-1">File uploaded successfully</p>
          <p className="text-xs text-gray-400 mt-1">Click to upload a different file</p>
        </>
      ) : (
        <>
          <HardDrive className="h-10 w-10 text-gray-400 mx-auto mb-2" />
          <p className="font-medium text-gray-700">Click to upload or drag and drop</p>
          <p className="text-sm text-gray-500 mt-1">CSV or Excel files only (max 5MB)</p>
        </>
      )}
    </div>
  );
};

export default UploadArea;
