// @ts-nocheck
import React, { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowUpDown } from "lucide-react";
import { format } from "date-fns";
import RefreshButton from "./RefreshButton";

const ROLE_LABELS: Record<string, string> = {
  superadmin: "Superadmin",
  uxsc: "UXSC",
  user_di: "User (DI)",
  user_iwf: "User (IWF-DI)",
  user_non_di: "User (non-DI)",
  dsta_user: "DSTA User",
  user_vendor: "User (Vendor)",
};

interface Props {
  logs: any[];
  profiles: any[];
  onRefresh?: () => Promise<any>;
}

const UserEngagementTable: React.FC<Props> = ({ logs, profiles, onRefresh }) => {
  const [roleFilter, setRoleFilter] = useState("all");
  const [sortCol, setSortCol] = useState("pageViews");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const userData = useMemo(() => {
    const userMap: Record<string, {
      role: string;
      lastLogin: string | null;
      pageViews: number;
      actions: number;
      featureCounts: Record<string, number>;
    }> = {};

    logs.forEach((log) => {
      const uid = log.user_id;
      if (!userMap[uid]) {
        userMap[uid] = { role: log.user_role || "unknown", lastLogin: null, pageViews: 0, actions: 0, featureCounts: {}, latestAt: log.created_at };
      }
      const u = userMap[uid];
      if (log.event_type === "login") {
        if (!u.lastLogin || log.created_at > u.lastLogin) u.lastLogin = log.created_at;
      }
      if (log.event_type === "page_view") u.pageViews++;
      if (log.event_type === "action") {
        u.actions++;
        u.featureCounts[log.event_name] = (u.featureCounts[log.event_name] || 0) + 1;
      }
      // Update role only if this log is more recent
      if (log.user_role && log.created_at >= u.latestAt) {
        u.role = log.user_role;
        u.latestAt = log.created_at;
      }
    });

    return Object.entries(userMap).map(([userId, data]) => {
      const profile = profiles.find(p => p.id === userId);
      const topFeature = Object.entries(data.featureCounts).sort((a, b) => b[1] - a[1])[0];
      return {
        userId,
        name: profile?.display_name || profile?.email || userId.slice(0, 8),
        role: data.role,
        lastLogin: data.lastLogin,
        pageViews: data.pageViews,
        actions: data.actions,
        topFeature: topFeature ? topFeature[0] : "-",
      };
    });
  }, [logs, profiles]);

  const filteredData = useMemo(() => {
    let data = userData;
    if (roleFilter !== "all") data = data.filter(u => u.role === roleFilter);
    return data.sort((a, b) => {
      const valA = a[sortCol] ?? 0;
      const valB = b[sortCol] ?? 0;
      if (typeof valA === "string" && typeof valB === "string") {
        return sortDir === "asc" ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return sortDir === "asc" ? (valA as number) - (valB as number) : (valB as number) - (valA as number);
    });
  }, [userData, roleFilter, sortCol, sortDir]);

  const toggleSort = (col: string) => {
    if (sortCol === col) {
      setSortDir(d => d === "asc" ? "desc" : "asc");
    } else {
      setSortCol(col);
      setSortDir("desc");
    }
  };

  const SortableHeader = ({ label, col }: { label: string; col: string }) => (
    <TableHead className="font-semibold cursor-pointer select-none" onClick={() => toggleSort(col)}>
      <div className="flex items-center gap-1">
        {label}
        <ArrowUpDown className={`h-3 w-3 ${sortCol === col ? "text-primary" : "text-muted-foreground"}`} />
      </div>
    </TableHead>
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CardTitle className="text-base">User Engagement</CardTitle>
            {onRefresh && <RefreshButton onRefresh={onRefresh} />}
          </div>
          <Select value={roleFilter} onValueChange={setRoleFilter}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Filter by role" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Roles</SelectItem>
              <SelectItem value="uxsc">UXSC</SelectItem>
              <SelectItem value="user_di">User (DI)</SelectItem>
              <SelectItem value="user_iwf">User (IWF-DI)</SelectItem>
              <SelectItem value="user_non_di">User (non-DI)</SelectItem>
              <SelectItem value="dsta_user">DSTA User</SelectItem>
              <SelectItem value="user_vendor">User (Vendor)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent>
        <div className="max-h-96 overflow-y-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <SortableHeader label="User" col="name" />
                <TableHead className="font-semibold">Role</TableHead>
                <SortableHeader label="Last Login" col="lastLogin" />
                <SortableHeader label="Page Views" col="pageViews" />
                <SortableHeader label="Actions" col="actions" />
                <TableHead className="font-semibold">Top Feature</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredData.slice(0, 50).map((user) => (
                <TableRow key={user.userId}>
                  <TableCell className="text-sm font-medium">{user.name}</TableCell>
                  <TableCell className="text-xs">{ROLE_LABELS[user.role] || user.role}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {user.lastLogin ? format(new Date(user.lastLogin), "dd MMM yyyy HH:mm") : "-"}
                  </TableCell>
                  <TableCell className="text-sm font-medium">{user.pageViews}</TableCell>
                  <TableCell className="text-sm font-medium">{user.actions}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{user.topFeature}</TableCell>
                </TableRow>
              ))}
              {filteredData.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground">No data</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        {filteredData.length > 50 && (
          <p className="text-xs text-muted-foreground mt-2">Showing top 50 of {filteredData.length} users</p>
        )}
      </CardContent>
    </Card>
  );
};

export default UserEngagementTable;
