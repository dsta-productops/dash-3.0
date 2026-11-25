// @ts-nocheck
// @ts-nocheck
import React, { useEffect, useState, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { format, subDays, startOfDay, isAfter, parseISO } from "date-fns";
import { useSidebar } from "@/components/ui/sidebar";
import OverviewCards from "@/components/AppAnalytics/OverviewCards";
import RoleUsageSection from "@/components/AppAnalytics/RoleUsageSection";
import ActivityCharts from "@/components/AppAnalytics/ActivityCharts";
import FeatureUsageTable from "@/components/AppAnalytics/FeatureUsageTable";
import UserEngagementTable from "@/components/AppAnalytics/UserEngagementTable";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2 } from "lucide-react";

const AppAnalytics = () => {
  const { isSuperAdmin } = useAuth();
  const navigate = useNavigate();
  const [logs, setLogs] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState("30");

  useEffect(() => {
    if (!isSuperAdmin) {
      navigate("/", { replace: true });
    }
  }, [isSuperAdmin, navigate]);

  const fetchLogs = useCallback(async () => {
    const since = subDays(new Date(), parseInt(dateRange)).toISOString();
    let allLogs: any[] = [];
    let from = 0;
    const pageSize = 1000;
    let hasMore = true;
    while (hasMore) {
      const { data, error } = await supabase
        .from("user_activity_logs")
        .select("id, user_id, user_role, event_type, event_name, created_at")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .range(from, from + pageSize - 1);
      if (error || !data) {
        hasMore = false;
      } else {
        allLogs = [...allLogs, ...data];
        hasMore = data.length === pageSize;
        from += pageSize;
      }
    }
    setLogs(allLogs);
    return allLogs;
  }, [dateRange]);

  const fetchProfiles = useCallback(async () => {
    const { data: profilesData } = await supabase
      .from("profiles")
      .select("id, display_name, email, created_at");
    setProfiles(profilesData || []);
  }, []);

  useEffect(() => {
    if (!isSuperAdmin) return;
    const fetchData = async () => {
      setLoading(true);
      await Promise.all([fetchLogs(), fetchProfiles()]);
      setLoading(false);
    };
    fetchData();
  }, [isSuperAdmin, dateRange, fetchLogs, fetchProfiles]);

  const { state } = useSidebar();
  const sidebarWidth = state === "expanded" ? "var(--sidebar-width)" : "var(--sidebar-width-icon)";
  const headerLeft = `calc(${sidebarWidth})`;

  const [isScrolled, setIsScrolled] = useState(false);
  useEffect(() => {
    const mainEl = document.querySelector('main');
    if (!mainEl) return;
    const handler = () => setIsScrolled(mainEl.scrollTop > 10);
    mainEl.addEventListener('scroll', handler);
    return () => mainEl.removeEventListener('scroll', handler);
  }, []);

  if (!isSuperAdmin) return null;

  if (loading) {
    return (
      <div>
        <div
          className="fixed top-12 z-30 bg-gray-50 transition-all duration-200"
          style={{ left: headerLeft, right: 0 }}
        >
          <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-3xl mb-1 font-sans font-semibold">App Analytics</h1>
              <p className="text-muted-foreground">Track user activity and feature usage across DASH</p>
            </div>
          </div>
        </div>
        <div className="h-[104px]" />
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Sticky Header */}
      <div
        className={`fixed top-12 z-30 bg-gray-50 transition-all duration-200 ${isScrolled ? 'shadow-md border-b border-border' : ''}`}
        style={{ left: headerLeft, right: 0 }}
      >
        <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl mb-1 font-sans font-semibold">App Analytics</h1>
            <p className="text-muted-foreground">Track user activity and feature usage across DASH</p>
          </div>
          <div className="flex items-end gap-3 mt-1 flex-wrap">
            <div className="w-48">
              <label className="text-sm mb-1 block text-gray-400 font-medium">Date Range</label>
              <Select value={dateRange} onValueChange={setDateRange}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="7">Last 7 days</SelectItem>
                  <SelectItem value="30">Last 30 days</SelectItem>
                  <SelectItem value="90">Last 90 days</SelectItem>
                  <SelectItem value="365">Last 365 days</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </div>
      <div className="h-[104px]" />

      <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12">
        <div className="space-y-8">
          <OverviewCards logs={logs} onRefresh={fetchLogs} />
          <RoleUsageSection logs={logs} onRefresh={fetchLogs} />
          <ActivityCharts logs={logs} dateRange={parseInt(dateRange)} onRefresh={fetchLogs} />
          <FeatureUsageTable logs={logs} onRefresh={fetchLogs} />
          <UserEngagementTable logs={logs} profiles={profiles} onRefresh={async () => { await Promise.all([fetchLogs(), fetchProfiles()]); }} />
        </div>
      </div>
    </div>
  );
};

export default AppAnalytics;
