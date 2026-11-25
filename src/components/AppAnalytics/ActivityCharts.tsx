// @ts-nocheck
import React, { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";
import RefreshButton from "./RefreshButton";
import { format, subDays, startOfDay, eachDayOfInterval } from "date-fns";

interface Props {
  logs: any[];
  dateRange: number;
  onRefresh?: () => Promise<any>;
}

const DAYS_OF_WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const ActivityCharts: React.FC<Props> = ({ logs, dateRange, onRefresh }) => {
  // Daily active users over time
  const dailyData = useMemo(() => {
    const now = new Date();
    const days = eachDayOfInterval({ start: subDays(now, dateRange - 1), end: now });

    return days.map((day) => {
      const dayStart = startOfDay(day);
      const dayEnd = new Date(dayStart.getTime() + 86400000);
      const dayLogs = logs.filter(l => {
        const d = new Date(l.created_at);
        return d >= dayStart && d < dayEnd;
      });
      return {
        date: format(day, "MMM dd"),
        dau: new Set(dayLogs.map(l => l.user_id)).size,
        logins: dayLogs.filter(l => l.event_type === "login").length,
      };
    });
  }, [logs, dateRange]);

  // Logins by day of week
  const dayOfWeekData = useMemo(() => {
    const counts = new Array(7).fill(0);
    logs.filter(l => l.event_type === "login").forEach(l => {
      counts[new Date(l.created_at).getDay()]++;
    });
    return DAYS_OF_WEEK.map((name, i) => ({ day: name, logins: counts[i] }));
  }, [logs]);

  // Logins by hour of day
  const hourData = useMemo(() => {
    const counts = new Array(24).fill(0);
    logs.filter(l => l.event_type === "login").forEach(l => {
      counts[new Date(l.created_at).getHours()]++;
    });
    return counts.map((count, i) => ({ hour: `${i}:00`, logins: count }));
  }, [logs]);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Daily Active Users</CardTitle>
          {onRefresh && <RefreshButton onRefresh={onRefresh} />}
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={dailyData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} interval={Math.max(0, Math.floor(dailyData.length / 10))} />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Line type="monotone" dataKey="dau" name="Active Users" stroke="#1b65f8" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="logins" name="Logins" stroke="#BF69F8" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Logins by Day of Week</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={dayOfWeekData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="logins" fill="#1b65f8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Logins by Hour of Day</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={hourData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="hour" tick={{ fontSize: 10 }} interval={2} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="logins" fill="#BF69F8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ActivityCharts;
