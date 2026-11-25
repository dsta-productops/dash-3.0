// @ts-nocheck
import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Send, Users, Loader2, Pencil, Eye, Save, X, Monitor, Smartphone, Maximize2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import RichTextEditor from "@/components/Notifications/RichTextEditor";
import SendModeSelector, { type SendMode } from "./SendModeSelector";

interface RecipientDetail {
  name: string;
  email: string;
}

interface InlineEmailEditorProps {
  onConfirmSend: (editedContent?: string, sendMode?: SendMode, groupedEmails?: string[]) => void;
  onSaveDraft?: (content: string) => void;
  onClose: () => void;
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

const InlineEmailEditor: React.FC<InlineEmailEditorProps> = ({
  onConfirmSend, onSaveDraft, onClose, previewData, isSending, isLoading, configTitle, canSend = true, draftContent,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editedHtml, setEditedHtml] = useState("");
  const [hasEdited, setHasEdited] = useState(false);
  const [sendMode, setSendMode] = useState<SendMode>("individual");
  const [groupedEmails, setGroupedEmails] = useState<string[]>([]);
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");
  const [fullPreviewOpen, setFullPreviewOpen] = useState(false);
  const [iframeHeight, setIframeHeight] = useState<number>(400);
  const iframeRef = React.useRef<HTMLIFrameElement | null>(null);

  const handleIframeLoad = () => {
    try {
      const doc = iframeRef.current?.contentDocument;
      if (doc?.body) {
        const h = Math.max(doc.body.scrollHeight, doc.documentElement?.scrollHeight || 0);
        setIframeHeight(Math.min(Math.max(h + 20, 300), 1200));
      }
    } catch {}
  };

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
    <Card className="border border-border shadow-sm animate-fade-in">
      <CardContent className="p-5 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-foreground">
            Email — {configTitle || "Notification"}
          </h3>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Generating email content…</p>
          </div>
        ) : previewData ? (
          <div className="space-y-4">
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
            <div>
              <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
                <span className="text-sm font-semibold text-foreground">
                  Email Content {isEditing && <Badge variant="secondary" className="ml-2 text-xs">Editing</Badge>}
                </span>
                <div className="flex items-center gap-2">
                  {hasEdited && !isEditing && (
                    <Badge variant="outline" className="text-xs text-amber-600 border-amber-300">Modified</Badge>
                  )}
                  {!isEditing && displayContent && (
                    <>
                      <div className="flex items-center rounded-md border bg-muted/40 p-0.5">
                        <Button
                          type="button"
                          variant={previewDevice === "desktop" ? "secondary" : "ghost"}
                          size="sm"
                          className="h-6 px-2 gap-1 text-xs"
                          onClick={() => setPreviewDevice("desktop")}
                        >
                          <Monitor className="h-3 w-3" />Desktop
                        </Button>
                        <Button
                          type="button"
                          variant={previewDevice === "mobile" ? "secondary" : "ghost"}
                          size="sm"
                          className="h-6 px-2 gap-1 text-xs"
                          onClick={() => setPreviewDevice("mobile")}
                        >
                          <Smartphone className="h-3 w-3" />Mobile
                        </Button>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="gap-1.5 h-7 text-xs"
                        onClick={() => setFullPreviewOpen(true)}
                      >
                        <Maximize2 className="h-3 w-3" />Full preview
                      </Button>
                    </>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="gap-1.5 h-7 text-xs"
                    onClick={() => setIsEditing(!isEditing)}
                  >
                    {isEditing ? (
                      <><Eye className="h-3 w-3" />Preview</>
                    ) : (
                      <><Pencil className="h-3 w-3" />Edit</>
                    )}
                  </Button>
                </div>
              </div>
              {isEditing ? (
                <RichTextEditor
                  content={editedHtml}
                  onChange={handleContentChange}
                />
              ) : displayContent ? (
                <div className="border rounded-md bg-muted/30 overflow-auto max-h-[600px] p-4 flex justify-center">
                  <iframe
                    ref={iframeRef}
                    onLoad={handleIframeLoad}
                    srcDoc={displayContent}
                    style={{
                      width: previewDevice === "mobile" ? "390px" : "100%",
                      maxWidth: previewDevice === "mobile" ? "390px" : "800px",
                      height: `${iframeHeight}px`,
                      background: "white",
                    }}
                    className="border rounded shadow-sm transition-all"
                    title="Email preview"
                    sandbox=""
                  />
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No content generated.</p>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-between pt-2 border-t">
              <div className="flex items-center gap-2">
                {canSend && onSaveDraft && (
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
                <Button variant="outline" onClick={onClose} disabled={isSending}>
                  {canSend ? "Cancel" : "Close"}
                </Button>
                {canSend && (
                  <Button
                    onClick={handleSend}
                    disabled={isSending || isLoading || !previewData || (sendMode === "custom" && groupedEmails.length === 0 && recipientDetails.length > 0)}
                    className="gap-1.5"
                  >
                    {isSending ? (
                      <><Loader2 className="h-4 w-4 animate-spin" />Sending…</>
                    ) : (
                      <><Send className="h-4 w-4" />Confirm & Send</>
                    )}
                  </Button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="py-12 text-center text-muted-foreground text-sm">
            Failed to generate email. Please try again.
          </div>
        )}
      </CardContent>

      <Dialog open={fullPreviewOpen} onOpenChange={setFullPreviewOpen}>
        <DialogContent className="max-w-5xl max-h-[95vh] p-0 flex flex-col">
          <DialogHeader className="p-4 border-b flex-row items-center justify-between space-y-0">
            <DialogTitle className="text-base">Email preview — {configTitle}</DialogTitle>
            <div className="flex items-center rounded-md border bg-muted/40 p-0.5 mr-8">
              <Button type="button" variant={previewDevice === "desktop" ? "secondary" : "ghost"} size="sm" className="h-6 px-2 gap-1 text-xs" onClick={() => setPreviewDevice("desktop")}>
                <Monitor className="h-3 w-3" />Desktop
              </Button>
              <Button type="button" variant={previewDevice === "mobile" ? "secondary" : "ghost"} size="sm" className="h-6 px-2 gap-1 text-xs" onClick={() => setPreviewDevice("mobile")}>
                <Smartphone className="h-3 w-3" />Mobile
              </Button>
            </div>
          </DialogHeader>
          <div className="flex-1 overflow-auto bg-muted/30 p-6 flex justify-center">
            {displayContent && (
              <iframe
                srcDoc={displayContent}
                style={{
                  width: previewDevice === "mobile" ? "390px" : "100%",
                  maxWidth: previewDevice === "mobile" ? "390px" : "900px",
                  minHeight: "80vh",
                  background: "white",
                }}
                className="border rounded shadow-sm"
                title="Email full preview"
                sandbox=""
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
};

export default InlineEmailEditor;
