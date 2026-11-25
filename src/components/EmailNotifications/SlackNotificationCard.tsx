// @ts-nocheck
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Send, MessageSquare, Eye, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";

/** Very small Slack mrkdwn → HTML renderer for preview only. */
function mrkdwnToHtml(text: string): string {
  if (!text) return "";
  const esc = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return esc
    .replace(/\*([^*\n]+)\*/g, "<strong>$1</strong>")
    .replace(/_([^_\n]+)_/g, "<em>$1</em>")
    .replace(/`([^`\n]+)`/g, "<code>$1</code>")
    .replace(/\n/g, "<br/>");
}

function SlackBlockPreview({ blocks }: { blocks: any[] }) {
  return (
    <div className="space-y-3 text-sm text-slate-800">
      {blocks?.map((b, i) => {
        if (b.type === "header") {
          return (
            <h3 key={i} className="text-lg font-bold text-slate-900">
              {b.text?.text}
            </h3>
          );
        }
        if (b.type === "divider") {
          return <hr key={i} className="border-slate-200" />;
        }
        if (b.type === "section") {
          return (
            <div
              key={i}
              className="leading-relaxed"
              dangerouslySetInnerHTML={{ __html: mrkdwnToHtml(b.text?.text || "") }}
            />
          );
        }
        if (b.type === "context") {
          return (
            <div
              key={i}
              className="text-xs text-slate-500"
              dangerouslySetInnerHTML={{
                __html: mrkdwnToHtml(
                  (b.elements || []).map((e: any) => e.text || "").join(" • ")
                ),
              }}
            />
          );
        }
        return null;
      })}
    </div>
  );
}

const SlackNotificationCard = () => {
  const [target, setTarget] = useState("");
  const [sending, setSending] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewData, setPreviewData] = useState<any>(null);

  const generatePreview = async () => {
    setPreviewing(true);
    setPreviewData(null);
    setPreviewOpen(true);
    try {
      const body: Record<string, unknown> = { preview: true };
      const t = target.trim();
      if (t) body.target = t;

      const { data, error } = await supabase.functions.invoke("send-weekly-slack-update", {
        body,
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setPreviewData(data);
    } catch (err: any) {
      toast.error("Failed to generate preview: " + (err.message || "Unknown error"));
      setPreviewOpen(false);
    } finally {
      setPreviewing(false);
    }
  };

  const handleSend = async () => {
    setSending(true);
    try {
      const body: Record<string, string> = {};
      const t = target.trim();
      if (t) body.target = t;

      const { data, error } = await supabase.functions.invoke("send-weekly-slack-update", {
        body,
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast.success(
        `Pulse summary sent to Slack${t ? ` (${t})` : ""}. ` +
          `Overall compliance: ${(data?.overallPct ?? 0).toFixed(1)}% across ${data?.chapters ?? 0} chapters.`
      );
      setPreviewOpen(false);
    } catch (err: any) {
      const msg = err?.message || "Unknown error";
      const hint = /missing_scope|lookupByEmail/i.test(msg)
        ? " Tip: email targets require users:read.email. Add that scope in the Slack connector, or use a #channel, channel ID, or Slack user ID."
        : "";
      toast.error("Failed to send Slack message: " + msg + hint);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="rounded-xl border border-white/10 bg-white/5 backdrop-blur-sm p-5 space-y-4">
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-lg bg-blue-500/10 text-blue-400">
          <MessageSquare className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <h3 className="text-base font-semibold text-foreground">Monthly Pulse Summary to Slack</h3>
          <p className="text-sm text-muted-foreground mt-0.5">
            Posts the same pulse-check summary used in the monthly email to a Slack channel or user.
            Preview the summary, then send it to a Slack channel or user.
          </p>
        </div>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="slack-target" className="text-xs text-muted-foreground">
          Target — Slack channel (#name), channel ID, user email, or Slack user ID
        </Label>
        <div className="flex gap-2">
          <Input
            id="slack-target"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            placeholder="#ux-updates, C123…, or U123…"
            className="flex-1"
            disabled={sending || previewing}
          />
          <Button
            onClick={generatePreview}
            disabled={sending || previewing || !target.trim()}
            variant="outline"
            className="gap-1.5"
          >
            {previewing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />}
            Preview
          </Button>
        </div>
      </div>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="sm:max-w-3xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Preview Slack Message — Monthly Pulse Check</DialogTitle>
          </DialogHeader>

          {previewing ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Generating Slack preview…</p>
            </div>
          ) : previewData?.blocks ? (
            <ScrollArea className="h-[60vh] max-h-[60vh] pr-3">
              <div className="rounded-md border bg-white p-4">
                <SlackBlockPreview blocks={previewData.blocks} />
              </div>
            </ScrollArea>
          ) : (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No preview available.
            </div>
          )}

          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setPreviewOpen(false)} disabled={sending}>
              Cancel
            </Button>
            <Button
              onClick={handleSend}
              disabled={sending || previewing || !previewData || !target.trim()}
              className="gap-1.5 bg-blue-500 hover:bg-blue-600 text-white"
            >
              {sending ? (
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
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SlackNotificationCard;
