// @ts-nocheck
import React, { useState, useEffect } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Send, Users, Loader2, Pencil, Eye, Save } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import RichTextEditor from "@/components/Notifications/RichTextEditor";
import SendModeSelector, { type SendMode } from "./SendModeSelector";

interface RecipientDetail {
  name: string;
  email: string;
}

interface EmailPreviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirmSend: (editedContent?: string, sendMode?: SendMode, groupedEmails?: string[]) => void;
  onSaveDraft?: (content: string) => void;
  previewData: {
    email_content: string | null;
    recipient_list: string[];
    recipient_details?: RecipientDetail[];
    recipients_count: number;
  } | null;
  isSending: boolean;
  isLoading: boolean;
  configTitle?: string;
  canSend?: boolean;
  draftContent?: string | null;
}

const EmailPreviewModal: React.FC<EmailPreviewModalProps> = ({
  open, onOpenChange, onConfirmSend, onSaveDraft, previewData, isSending, isLoading, configTitle, canSend = true, draftContent,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editedHtml, setEditedHtml] = useState("");
  const [hasEdited, setHasEdited] = useState(false);
  const [sendMode, setSendMode] = useState<SendMode>("individual");
  const [groupedEmails, setGroupedEmails] = useState<string[]>([]);

  // Initialize edited content when preview data loads or draft is provided
  useEffect(() => {
    if (draftContent) {
      setEditedHtml(draftContent);
      setHasEdited(true);
      setIsEditing(true);
    } else if (previewData?.email_content) {
      setEditedHtml(previewData.email_content);
      setHasEdited(false);
    }
  }, [previewData?.email_content, draftContent]);

  // Reset state when modal closes
  useEffect(() => {
    if (!open) {
      setIsEditing(false);
      setHasEdited(false);
      setSendMode("individual");
      setGroupedEmails([]);
    }
  }, [open]);

  const handleToggleEdit = () => {
    setIsEditing(!isEditing);
  };

  const handleContentChange = (html: string) => {
    setEditedHtml(html);
    setHasEdited(true);
  };

  const handleSend = () => {
    onConfirmSend(
      hasEdited ? editedHtml : undefined,
      sendMode,
      sendMode === "custom" ? groupedEmails : undefined
    );
  };

  const handleSaveDraft = () => {
    if (onSaveDraft) {
      onSaveDraft(editedHtml);
    }
  };

  const displayContent = hasEdited ? editedHtml : previewData?.email_content;
  const recipientDetails = previewData?.recipient_details || [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange} modal={true}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] flex flex-col" onPointerDownOutside={(e) => e.preventDefault()} onInteractOutside={(e) => e.preventDefault()} onFocusOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle>Preview Email — {configTitle || "Notification"}</DialogTitle>
            {!isLoading && previewData?.email_content && (
              <Button
                variant="ghost"
                size="sm"
                className="gap-1.5 h-7 text-xs"
                onClick={handleToggleEdit}
              >
                {isEditing ? (
                  <>
                    <Eye className="h-3 w-3" />
                    Preview
                  </>
                ) : (
                  <>
                    <Pencil className="h-3 w-3" />
                    Edit
                  </>
                )}
              </Button>
            )}
          </div>
        </DialogHeader>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Generating email preview…</p>
          </div>
        ) : previewData ? (
          <div className="flex-1 overflow-hidden space-y-4">
            {/* Recipients */}
            <div>
              <div className="flex items-center gap-1.5 mb-2">
                <Users className="h-4 w-4 text-primary" />
                <span className="text-sm font-semibold text-foreground">
                  Recipients ({recipientDetails.length || previewData.recipient_list?.length || previewData.recipients_count})
                </span>
              </div>
              {(recipientDetails.length > 0 || previewData.recipient_list?.length > 0) ? (
                <ScrollArea className="max-h-24">
                  <div className="flex flex-wrap gap-1.5">
                    {recipientDetails.length > 0
                      ? recipientDetails.map((r, i) => (
                          <Badge key={i} variant="outline" className="text-xs font-normal">
                            {r.name ? `${r.name} (${r.email})` : r.email}
                          </Badge>
                        ))
                      : previewData.recipient_list.map((email, i) => (
                          <Badge key={i} variant="outline" className="text-xs font-normal">
                            {email}
                          </Badge>
                        ))
                    }
                  </div>
                </ScrollArea>
              ) : (
                <p className="text-xs text-muted-foreground">No recipients resolved.</p>
              )}
            </div>

            {/* Send Mode Selector */}
            {canSend && (
              <SendModeSelector
                sendMode={sendMode}
                onSendModeChange={setSendMode}
                recipientDetails={recipientDetails}
                groupedEmails={groupedEmails}
                onGroupedEmailsChange={setGroupedEmails}
              />
            )}

            {/* Email Content - Edit or Preview */}
            <div className="flex-1">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-semibold text-foreground">
                  Email Content {isEditing && <Badge variant="secondary" className="ml-2 text-xs">Editing</Badge>}
                </span>
                {hasEdited && !isEditing && (
                  <Badge variant="outline" className="text-xs text-amber-600 border-amber-300">Modified</Badge>
                )}
              </div>
              {isEditing ? (
                <RichTextEditor
                  content={editedHtml}
                  onChange={handleContentChange}
                />
              ) : displayContent ? (
                <div className="border rounded-md bg-white overflow-auto max-h-[350px]">
                  <iframe
                    srcDoc={displayContent}
                    className="w-full min-h-[300px] border-0"
                    title="Email preview"
                    sandbox=""
                  />
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No content generated.</p>
              )}
            </div>
          </div>
        ) : (
          <div className="py-12 text-center text-muted-foreground text-sm">
            Failed to generate preview. Please try again.
          </div>
        )}

        <DialogFooter className="mt-4">
          <div className="flex items-center gap-2 w-full justify-between">
            <div className="flex items-center gap-2">
              {canSend && previewData && onSaveDraft && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleSaveDraft}
                  disabled={isSending || isLoading || !editedHtml}
                  className="gap-1.5"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save as Draft
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSending}>
                {canSend ? "Cancel" : "Close"}
              </Button>
              {canSend && (
                <Button
                  onClick={handleSend}
                  disabled={isSending || isLoading || !previewData || (sendMode === "custom" && groupedEmails.length === 0 && recipientDetails.length > 0)}
                  className="gap-1.5"
                >
                  {isSending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Sending…
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      Confirm & Send
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default EmailPreviewModal;
