// @ts-nocheck
import React from "react";
import { Navigate } from "react-router-dom";
import ChaptersTab from "@/components/ManageDatabase/ChaptersTab";
import { useAuth } from "@/contexts/AuthContext";

const ManageChapters: React.FC = () => {
  const { isUXSC, isSuperAdmin } = useAuth();

  if (!isUXSC && !isSuperAdmin) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      <div className="mb-8">
        <h1 className="mb-1 text-left text-3xl font-semibold">Chapters</h1>
        <p className="text-muted-foreground text-left">View and manage chapter configurations</p>
      </div>
      <ChaptersTab />
    </div>
  );
};

export default ManageChapters;