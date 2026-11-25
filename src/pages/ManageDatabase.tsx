// @ts-nocheck
import React, { useState, useEffect } from "react";
import { useSearchParams, Navigate } from "react-router-dom";
import { BookmarkTabs as Tabs, BookmarkTabsContent as TabsContent, BookmarkTabsList as TabsList, BookmarkTabsTrigger as TabsTrigger } from "@/components/ui/tabs-like-bookmark";
import NotificationsTab from "@/components/ManageDatabase/NotificationsTab";
import EmailDomainsTab from "@/components/ManageDatabase/EmailDomainsTab";
import { useAuth } from "@/contexts/AuthContext";

const ManageDatabase: React.FC = () => {
  const { isSuperAdmin } = useAuth();
  const [searchParams] = useSearchParams();
  const defaultTab = "notifications";
  const tabFromUrl = searchParams.get("tab") || defaultTab;
  const [selectedTabValue, setSelectedTabValue] = useState(tabFromUrl);

  useEffect(() => {
    setSelectedTabValue(tabFromUrl);
  }, [tabFromUrl]);

  if (!isSuperAdmin) {
    return <Navigate to="/" replace />;
  }

  return <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      <div className="mb-8">
        <h1 className="mb-1 text-left text-3xl font-semibold">Admin Settings</h1>
        <p className="text-muted-foreground text-left">Manage notifications and email domain configurations</p>
      </div>
      
      <Tabs value={selectedTabValue} onValueChange={setSelectedTabValue} className="w-full bg-transparent">
        <TabsList className="mb-0 justify-start">
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="email-domains">Email Domains</TabsTrigger>
        </TabsList>
        
        <div className="h-px bg-white"></div>
        
        <TabsContent value="notifications" className="px-4 pb-4 py-[16px]">
          <div className="w-full"><NotificationsTab /></div>
        </TabsContent>

        <TabsContent value="email-domains" className="px-4 pb-4 py-[16px]">
          <div className="w-full"><EmailDomainsTab /></div>
        </TabsContent>
      </Tabs>
    </div>;
};
export default ManageDatabase;