// @ts-nocheck
import React, { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, ChevronRight } from "lucide-react";
import RefreshButton from "./RefreshButton";

const PAGE_LABELS: Record<string, string> = {
  "/": "Home",
  "/pulse-check": "Pulse Check",
  "/surveys": "Surveys",
  "/create-survey": "Create Survey",
  "/test-results": "Test Results",
  "/manage-database": "Manage Database",
  "/notifications": "Notifications",
  "/help-centre": "Help Centre",
  "/email-notifications": "Email Notifications",
  "/ai-analytics": "AI Analytics",
  "/question-bank": "Question Bank",
  "/admin-feedback": "Admin Feedback",
  "/submit-feedback": "Submit Feedback",
  "/app-analytics": "App Analytics",
};

const ACTION_LABELS: Record<string, string> = {
  survey_created: "Survey Created",
  survey_submitted: "Survey Submitted",
  test_results_uploaded: "Test Results Uploaded",
  pulse_check_viewed: "Pulse Check Viewed",
  pulse_remark_submitted: "Pulse Remark Submitted",
  help_centre_viewed: "Help Centre Viewed",
  help_article_viewed: "Help Article Viewed",
  help_centre_search: "Help Centre Search",
  topbar_search_performed: "TopBar Search",
  hero_search_performed: "Hero Search",
  ai_chat_used: "AI Chat Used",
  project_viewed: "Project Viewed",
  notification_clicked: "Notification Clicked",
};

interface Props {
  logs: any[];
  onRefresh?: () => Promise<any>;
}

const FeatureUsageTable: React.FC<Props> = ({ logs, onRefresh }) => {
  const [searchOpen, setSearchOpen] = useState(false);

  // Most visited pages
  const pageRanking = useMemo(() => {
    const pageMap: Record<string, number> = {};
    logs.filter(l => l.event_type === "page_view").forEach(l => {
      // Normalize dynamic routes
      let page = l.event_name;
      if (page.startsWith("/project/")) page = "/project/:id";
      else if (page.startsWith("/chapter/")) page = "/chapter/:id";
      else if (page.startsWith("/staff/")) page = "/staff/:id";
      else if (page.startsWith("/portfolio/")) page = "/portfolio/:id";
      else if (page.startsWith("/notifications/")) page = "/notifications/:id";
      pageMap[page] = (pageMap[page] || 0) + 1;
    });
    return Object.entries(pageMap)
      .map(([page, count]) => ({ page, label: PAGE_LABELS[page] || page, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 15);
  }, [logs]);

  // Action counts
  const actionRanking = useMemo(() => {
    const actionMap: Record<string, number> = {};
    logs.filter(l => l.event_type === "action").forEach(l => {
      actionMap[l.event_name] = (actionMap[l.event_name] || 0) + 1;
    });
    return Object.entries(actionMap)
      .map(([action, count]) => ({ action, label: ACTION_LABELS[action] || action, count }))
      .sort((a, b) => b.count - a.count);
  }, [logs]);

  // Top search terms
  const searchData = useMemo(() => {
    const searchLogs = logs.filter(l => l.event_type === "action" && l.event_name.includes("search"));
    const termMap: Record<string, number> = {};
    const sourceMap: Record<string, number> = {};
    searchLogs.forEach(l => {
      sourceMap[l.event_name] = (sourceMap[l.event_name] || 0) + 1;
      const query = l.metadata?.query;
      if (query) termMap[query.toLowerCase()] = (termMap[query.toLowerCase()] || 0) + 1;
    });
    const topTerms = Object.entries(termMap)
      .map(([term, count]) => ({ term, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
    return { sources: sourceMap, topTerms };
  }, [logs]);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Most Visited Pages</CardTitle>
            {onRefresh && <RefreshButton onRefresh={onRefresh} />}
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="font-semibold">#</TableHead>
                  <TableHead className="font-semibold">Page</TableHead>
                  <TableHead className="font-semibold text-right">Views</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageRanking.map((row, i) => (
                  <TableRow key={row.page}>
                    <TableCell className="text-muted-foreground">{i + 1}</TableCell>
                    <TableCell className="text-sm">{row.label}</TableCell>
                    <TableCell className="text-right font-medium">{row.count}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Feature Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="font-semibold">Action</TableHead>
                  <TableHead className="font-semibold text-right">Count</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {actionRanking.map((row) => (
                  <TableRow key={row.action}>
                    <TableCell className="text-sm">{row.label}</TableCell>
                    <TableCell className="text-right font-medium">{row.count}</TableCell>
                  </TableRow>
                ))}
                {actionRanking.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={2} className="text-center text-muted-foreground">No actions tracked yet</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Search analytics */}
      <Collapsible open={searchOpen} onOpenChange={setSearchOpen}>
        <Card>
          <CardHeader>
            <CollapsibleTrigger className="flex items-center gap-2 w-full text-left">
              {searchOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              <CardTitle className="text-base">Search Analytics</CardTitle>
            </CollapsibleTrigger>
          </CardHeader>
          <CollapsibleContent>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <h4 className="text-sm font-semibold mb-2">Search by Source</h4>
                  <div className="space-y-1">
                    {Object.entries(searchData.sources).map(([source, count]) => (
                      <div key={source} className="flex justify-between text-sm">
                        <span>{ACTION_LABELS[source] || source}</span>
                        <Badge variant="secondary">{count}</Badge>
                      </div>
                    ))}
                    {Object.keys(searchData.sources).length === 0 && (
                      <p className="text-sm text-muted-foreground">No searches yet</p>
                    )}
                  </div>
                </div>
                <div>
                  <h4 className="text-sm font-semibold mb-2">Top Search Terms</h4>
                  <div className="space-y-1">
                    {searchData.topTerms.map((t) => (
                      <div key={t.term} className="flex justify-between text-sm">
                        <span className="truncate mr-2">"{t.term}"</span>
                        <Badge variant="secondary">{t.count}</Badge>
                      </div>
                    ))}
                    {searchData.topTerms.length === 0 && (
                      <p className="text-sm text-muted-foreground">No search terms yet</p>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>
    </div>
  );
};

export default FeatureUsageTable;
