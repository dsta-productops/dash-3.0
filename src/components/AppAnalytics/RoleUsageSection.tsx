// @ts-nocheck
import React, { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import RefreshButton from "./RefreshButton";

const ROLE_LABELS: Record<string, string> = {
  uxsc: "UXSC",
  user_di: "User (DI)",
  user_iwf: "User (IWF)",
  user_non_di: "User (non-DI)",
  dsta_user: "DSTA User",
  user_vendor: "User (Vendor)",
};

const ROLE_COLORS: Record<string, string> = {
  uxsc: "#BF69F8",
  user_di: "#1b65f8",
  user_iwf: "#00B4A3",
  user_non_di: "#09AF20",
  dsta_user: "#22c55e",
  user_vendor: "#09AF20",
};

interface Props {
  logs: any[];
  onRefresh?: () => Promise<any>;
}

const RoleUsageSection: React.FC<Props> = ({ logs, onRefresh }) => {
  const roleData = useMemo(() => {
    const roleMap: Record<string, { logins: number; pageViews: number; actions: number; users: Set<string> }> = {};

    logs.forEach((log) => {
      const role = log.user_role || "unknown";
      if (role === "superadmin") return;
      if (!roleMap[role]) roleMap[role] = { logins: 0, pageViews: 0, actions: 0, users: new Set() };
      roleMap[role].users.add(log.user_id);
      if (log.event_type === "login") roleMap[role].logins++;
      if (log.event_type === "page_view") roleMap[role].pageViews++;
      if (log.event_type === "action") roleMap[role].actions++;
    });

    return Object.entries(roleMap).map(([role, data]) => ({
      role,
      label: ROLE_LABELS[role] || role,
      activeUsers: data.users.size,
      logins: data.logins,
      pageViews: data.pageViews,
      actions: data.actions,
      color: ROLE_COLORS[role] || "#94a3b8",
    })).sort((a, b) => b.activeUsers - a.activeUsers);
  }, [logs]);

  const pieData = roleData.map(r => ({ name: r.label, value: r.activeUsers, color: r.color }));

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Active Users by Role</CardTitle>
          {onRefresh && <RefreshButton onRefresh={onRefresh} />}
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={250} style={{ marginLeft: -40 }}>
            <BarChart data={roleData} layout="vertical" margin={{ left: 0, right: 20 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" />
              <YAxis dataKey="label" type="category" width={120} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="activeUsers" name="Active Users">
                {roleData.map((entry, index) => (
                  <Cell key={index} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Role Distribution</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center gap-4 h-[250px]">
              <div className="w-[180px] h-[180px] shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} strokeWidth={1} stroke="#fff">
                      {pieData.map((entry, index) => (
                        <Cell key={index} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-col gap-1.5">
                {pieData.map((entry, index) => (
                  <div key={index} className="flex items-center gap-2 text-sm">
                    <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: entry.color }} />
                    <span className="text-xs text-gray-700">{entry.value} {entry.name}</span>
                  </div>
                ))}
              </div>
            </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default RoleUsageSection;
