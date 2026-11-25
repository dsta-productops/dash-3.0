// @ts-nocheck
import React from "react";
import { Navigate } from "react-router-dom";
import ProjectsTab from "@/components/ManageDatabase/ProjectsTab";
import { useAuth } from "@/contexts/AuthContext";

const ManageProjects: React.FC = () => {
  const { isUXSC, isSuperAdmin } = useAuth();

  if (!isUXSC && !isSuperAdmin) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      <div className="mb-8">
        <h1 className="mb-1 text-left text-3xl font-semibold">Projects</h1>
        <p className="text-muted-foreground text-left">View and manage all projects across portfolios</p>
      </div>
      <ProjectsTab />
    </div>
  );
};

export default ManageProjects;