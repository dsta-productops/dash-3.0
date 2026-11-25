// @ts-nocheck
import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Pencil, Trash2, Send, Clock, Calendar, Mail } from "lucide-react";
import { format } from "date-fns";

const emailTypeLabels = {
  pulse_update: "Pulse Check Update",
  pulse_reminder: "Pulse Check Reminder",
  monthly_ai_summary: "Monthly AI Summary",
  pulse_slack_format: "Monthly Pulse (Slack format)",
};

const weekLabels = ["1st", "2nd", "3rd", "4th"];
const dayLabels = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const recipientLabels = {
  uxsc_members: "UXSC Members",
  project_team: "Project Team",
  all: "All Users",
};

interface EmailConfig {
  id: string;
  title: string;
  description: string | null;
  email_type: string;
  frequency: string;
  schedule_week: number | null;
  schedule_day_of_week: number | null;
  is_active: boolean;
  last_sent_at: string | null;
  recipients: string;
  additional_emails: string[] | null;
  created_at: string;
}

interface EmailConfigCardProps {
  config: EmailConfig;
  onEdit: (config: EmailConfig) => void;
  onDelete: (config: EmailConfig) => void;
  onPreview: (config: EmailConfig) => void;
  onSendNow: (config: EmailConfig) => void;
  onToggleActive: (config: EmailConfig, active: boolean) => void;
  isSending?: boolean;
}

const EmailConfigCard: React.FC<EmailConfigCardProps> = ({
  config,
  onEdit,
  onDelete,
  onPreview,
  onSendNow,
  onToggleActive,
  isSending,
}) => {
  return (
    <Card className="border border-border shadow-sm">
      <CardContent className="p-5">
        <div className="flex flex-col gap-3">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                 <h3 className="font-semibold text-foreground truncate">{config.title}</h3>
                <Badge variant="secondary" className="text-xs shrink-0">
                  {emailTypeLabels[config.email_type] || config.email_type}
                </Badge>
              </div>
              {config.description && (
                <p className="text-sm text-muted-foreground mb-3">{config.description}</p>
              )}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {config.frequency === "monthly"
                    ? `${weekLabels[(config.schedule_week || 1) - 1]} ${dayLabels[config.schedule_day_of_week ?? 1]} of every month`
                    : "Manual only"}
                </span>
                <span>To: {recipientLabels[config.recipients] || config.recipients}</span>
                {config.additional_emails?.length > 0 && (
                  <span>+{config.additional_emails.length} additional</span>
                )}
                {config.last_sent_at && (
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    Last sent: {format(new Date(config.last_sent_at), "dd MMM yyyy, HH:mm")}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Switch
                checked={config.is_active}
                onCheckedChange={(checked) => onToggleActive(config, checked)}
                className="scale-75"
              />
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onEdit(config)}>
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => onDelete(config)}>
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 h-7 text-xs"
              onClick={() => onPreview(config)}
              disabled={isSending}
            >
              <Mail className="h-3 w-3" />
              Generate Email
            </Button>
            <Button
              size="sm"
              className="gap-1.5 h-7 text-xs"
              onClick={() => onSendNow(config)}
              disabled={isSending}
            >
              <Send className="h-3 w-3" />
              Send Now
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default EmailConfigCard;
