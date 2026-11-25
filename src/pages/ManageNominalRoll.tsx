// @ts-nocheck
import React from "react";
import { Navigate } from "react-router-dom";
import NominalRollTab from "@/components/ManageDatabase/NominalRoll/NominalRollTab";
import { useAuth } from "@/contexts/AuthContext";

const ManageNominalRoll: React.FC = () => {
  const { isUXSC, isSuperAdmin } = useAuth();

  if (!isUXSC && !isSuperAdmin) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      <div className="mb-8">
        <h1 className="mb-1 text-left text-3xl font-semibold">Nominal Roll</h1>
        <p className="text-muted-foreground text-left">Manage team members and their assignments</p>
      </div>
      <NominalRollTab />
    </div>
  );
};

export default ManageNominalRoll;