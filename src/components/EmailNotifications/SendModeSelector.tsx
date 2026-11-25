// @ts-nocheck
import React from "react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Users, User, UserCheck } from "lucide-react";

export type SendMode = "group_all" | "individual" | "custom";

interface RecipientDetail {
  name: string;
  email: string;
}

interface SendModeSelectorProps {
  sendMode: SendMode;
  onSendModeChange: (mode: SendMode) => void;
  recipientDetails: RecipientDetail[];
  groupedEmails: string[];
  onGroupedEmailsChange: (emails: string[]) => void;
}

const SendModeSelector: React.FC<SendModeSelectorProps> = ({
  sendMode,
  onSendModeChange,
  recipientDetails,
  groupedEmails,
  onGroupedEmailsChange,
}) => {
  const toggleGroupedEmail = (email: string) => {
    if (groupedEmails.includes(email)) {
      onGroupedEmailsChange(groupedEmails.filter((e) => e !== email));
    } else {
      onGroupedEmailsChange([...groupedEmails, email]);
    }
  };

  const selectAll = () => {
    onGroupedEmailsChange(recipientDetails.map((r) => r.email));
  };

  const deselectAll = () => {
    onGroupedEmailsChange([]);
  };

  return (
    <div className="space-y-3">
      <span className="text-sm font-semibold text-foreground">Send Mode</span>
      <RadioGroup
        value={sendMode}
        onValueChange={(val) => onSendModeChange(val as SendMode)}
        className="space-y-2"
      >
        <div className="flex items-center space-x-2">
          <RadioGroupItem value="individual" id="mode-individual" />
          <Label htmlFor="mode-individual" className="flex items-center gap-1.5 text-sm cursor-pointer">
            <User className="h-3.5 w-3.5 text-muted-foreground" />
            Send individual emails to each recipient
          </Label>
        </div>
        <div className="flex items-center space-x-2">
          <RadioGroupItem value="group_all" id="mode-group" />
          <Label htmlFor="mode-group" className="flex items-center gap-1.5 text-sm cursor-pointer">
            <Users className="h-3.5 w-3.5 text-muted-foreground" />
            Send one email to all recipients together
          </Label>
        </div>
        <div className="flex items-center space-x-2">
          <RadioGroupItem value="custom" id="mode-custom" />
          <Label htmlFor="mode-custom" className="flex items-center gap-1.5 text-sm cursor-pointer">
            <UserCheck className="h-3.5 w-3.5 text-muted-foreground" />
            Custom — select recipients to group in one email, rest get individual
          </Label>
        </div>
      </RadioGroup>

      {sendMode === "custom" && recipientDetails.length > 0 && (
        <div className="mt-2 border rounded-md p-3 bg-muted/30">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-muted-foreground">
              Select recipients to receive a grouped email ({groupedEmails.length} selected)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={selectAll}
                className="text-xs text-primary hover:underline"
              >
                Select all
              </button>
              <button
                type="button"
                onClick={deselectAll}
                className="text-xs text-muted-foreground hover:underline"
              >
                Deselect all
              </button>
            </div>
          </div>
          <ScrollArea className="max-h-32">
            <div className="space-y-1.5">
              {recipientDetails.map((r, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Checkbox
                    id={`group-${i}`}
                    checked={groupedEmails.includes(r.email)}
                    onCheckedChange={() => toggleGroupedEmail(r.email)}
                  />
                  <Label htmlFor={`group-${i}`} className="text-xs font-normal cursor-pointer">
                    {r.name ? `${r.name} (${r.email})` : r.email}
                  </Label>
                </div>
              ))}
            </div>
          </ScrollArea>
          {groupedEmails.length > 0 && (
            <div className="mt-2 pt-2 border-t">
              <p className="text-xs text-muted-foreground">
                <strong>{groupedEmails.length}</strong> recipient(s) will receive one grouped email.{" "}
                <strong>{recipientDetails.length - groupedEmails.length}</strong> will receive individual emails.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SendModeSelector;
