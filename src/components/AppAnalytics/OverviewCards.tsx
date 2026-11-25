// @ts-nocheck
import React, { useMemo } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Users, LogIn, Eye, Zap } from "lucide-react";
import RefreshButton from "./RefreshButton";
import { startOfDay, subDays, subWeeks, startOfWeek, format } from "date-fns";

interface Props {
  logs: any[];
  onRefresh?: () => Promise<any>;
}

const OverviewCards: React.FC<Props> = ({ logs, onRefresh }) => {
  const stats = useMemo(() => {
    const now = new Date();
    const today = startOfDay(now);
    const weekAgo = subDays(now, 7);
    const monthAgo = subDays(now, 30);

    const uniqueUsersToday = new Set(logs.filter(l => new Date(l.created_at) >= today).map(l => l.user_id)).size;
    const uniqueUsersWeek = new Set(logs.filter(l => new Date(l.created_at) >= weekAgo).map(l => l.user_id)).size;
    const uniqueUsersMonth = new Set(logs.filter(l => new Date(l.created_at) >= monthAgo).map(l => l.user_id)).size;

    const totalLogins = logs.filter(l => l.event_type === "login").length;
    const totalPageViews = logs.filter(l => l.event_type === "page_view").length;
    const totalActions = logs.filter(l => l.event_type === "action").length;

    // Avg pages per session (approximate: page_views / unique logins)
    const avgPagesPerSession = totalLogins > 0 ? Math.round((totalPageViews / totalLogins) * 10) / 10 : 0;

    return { uniqueUsersToday, uniqueUsersWeek, uniqueUsersMonth, totalLogins, totalPageViews, totalActions, avgPagesPerSession };
  }, [logs]);

  const cards = [
    { label: "DAU / WAU / MAU", value: `${stats.uniqueUsersToday} / ${stats.uniqueUsersWeek} / ${stats.uniqueUsersMonth}`, icon: Users, color: "text-blue-600" },
    { label: "Total Logins", value: stats.totalLogins.toLocaleString(), icon: LogIn, color: "text-green-600" },
    { label: "Avg Pages / Session", value: stats.avgPagesPerSession, icon: Eye, color: "text-purple-600" },
    { label: "Total Actions", value: stats.totalActions.toLocaleString(), icon: Zap, color: "text-orange-600" },
  ];

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold">Overview</h3>
        {onRefresh && <RefreshButton onRefresh={onRefresh} />}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <Card key={card.label}>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">{card.label}</p>
                  <p className="text-2xl font-bold mt-1">{card.value}</p>
                </div>
                <card.icon className={`h-8 w-8 ${card.color} opacity-70`} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};

export default OverviewCards;
