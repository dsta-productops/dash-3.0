
// @ts-nocheck
import React, { useState } from "react";
import CustomButton from "./CustomButton";
import { X } from "lucide-react";

interface ProjectFormProps {
  chapterId: string;
  onSubmit: (name: string) => void;
  onCancel: () => void;
}

const ProjectForm: React.FC<ProjectFormProps> = ({ 
  chapterId, 
  onSubmit, 
  onCancel 
}) => {
  const [projectName, setProjectName] = useState("");
  const [error, setError] = useState("");
  
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!projectName.trim()) {
      setError("Project name is required");
      return;
    }
    
    onSubmit(projectName);
    setProjectName("");
    setError("");
  };
  
  return (
    <div className="bg-white border border-gray-200 rounded-lg p-6 shadow-sm mb-6 animate-fade-in">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-medium text-neutral-900">Add New Project</h3>
        <button 
          onClick={onCancel}
          className="p-1 rounded-full hover:bg-gray-100"
          aria-label="Close"
        >
          <X className="h-5 w-5 text-gray-500" />
        </button>
      </div>
      
      <form onSubmit={handleSubmit}>
        <div className="mb-4">
          <label htmlFor="projectName" className="block text-sm font-medium text-neutral-700 mb-1">
            Project Name
          </label>
          <input
            type="text"
            id="projectName"
            value={projectName}
            onChange={(e) => {
              setProjectName(e.target.value);
              setError("");
            }}
            className={`w-full px-4 py-2 border rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
              error ? "border-red-300" : "border-neutral-300"
            }`}
            placeholder="Enter project name"
          />
          {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
        </div>
        
        <div className="flex space-x-3">
          <CustomButton 
            variant="primary" 
            type="submit"
          >
            Add Project
          </CustomButton>
          <CustomButton 
            variant="outline" 
            type="button" 
            onClick={onCancel}
          >
            Cancel
          </CustomButton>
        </div>
      </form>
    </div>
  );
};

export default ProjectForm;
