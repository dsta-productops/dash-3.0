// @ts-nocheck
import React, { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import EmailConfigCard from "@/components/EmailNotifications/EmailConfigCard";
import EmailConfigModal from "@/components/EmailNotifications/EmailConfigModal";
import InlineEmailEditor from "@/components/EmailNotifications/InlineEmailEditor";
import SendHistoryTable from "@/components/EmailNotifications/SendHistoryTable";
import SlackNotificationCard from "@/components/EmailNotifications/SlackNotificationCard";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const EmailNotifications = () => {
  const { isSuperAdmin, supabaseUser } = useAuth();
  const [configs, setConfigs] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editConfig, setEditConfig] = useState(null);
  const [deleteConfig, setDeleteConfig] = useState(null);
  const [sendingId, setSendingId] = useState(null);

  // Inline editor state
  const [activeConfig, setActiveConfig] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [confirmSending, setConfirmSending] = useState(false);
  const [canSend, setCanSend] = useState(true);
  const [draftContent, setDraftContent] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    const [configRes, historyRes] = await Promise.all([
      supabase.from("email_notification_configs").select("*").order("created_at", { ascending: false }),
      supabase.from("email_send_history").select("*").order("sent_at", { ascending: false }).limit(50),
    ]);
    if (configRes.data) setConfigs(configRes.data);
    if (historyRes.data) setHistory(historyRes.data);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  const configMap = useMemo(() => {
    const map = {};
    configs.forEach((c) => { map[c.id] = c.title; });
    return map;
  }, [configs]);

  const handleSave = async (data) => {
    if (editConfig) {
      const { error } = await supabase
        .from("email_notification_configs")
        .update(data)
        .eq("id", editConfig.id);
      if (error) { toast.error("Failed to update: " + error.message); return; }
      toast.success("Config updated");
    } else {
      const { error } = await supabase
        .from("email_notification_configs")
        .insert({ ...data, created_by: supabaseUser?.id || null });
      if (error) { toast.error("Failed to create: " + error.message); return; }
      toast.success("Config created");
    }
    setModalOpen(false);
    setEditConfig(null);
    fetchData();
  };

  const handleDelete = async () => {
    if (!deleteConfig) return;
    const { error } = await supabase
      .from("email_notification_configs")
      .delete()
      .eq("id", deleteConfig.id);
    if (error) { toast.error("Failed to delete: " + error.message); return; }
    toast.success("Config deleted");
    setDeleteConfig(null);
    fetchData();
  };

  const handleToggleActive = async (config, active) => {
    const { error } = await supabase
      .from("email_notification_configs")
      .update({ is_active: active })
      .eq("id", config.id);
    if (error) { toast.error("Failed to update: " + error.message); return; }
    fetchData();
  };

  const resetEditorState = () => {
    setActiveConfig(null);
    setPreviewData(null);
    setCanSend(true);
    setDraftContent(null);
  };

  const openEditor = async (config, sendable = true) => {
    setActiveConfig(config);
    setPreviewData(null);
    setPreviewLoading(true);
    setCanSend(sendable);

    const savedDraft = localStorage.getItem(`email_draft_${config.id}`);
    setDraftContent(savedDraft || null);

    try {
      const { data, error } = await supabase.functions.invoke("trigger-email-send", {
        body: { config_id: config.id, preview: true },
      });
      if (error) throw error;
      setPreviewData(data);
    } catch (err) {
      toast.error("Failed to generate email: " + (err.message || "Unknown error"));
      setPreviewData(null);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleSendNow = async (config) => {
    await openEditor(config, true);
  };

  const handleGenerateEmail = async (config) => {
    await openEditor(config, true);
  };

  const handleSaveDraft = (content: string) => {
    if (!activeConfig) return;
    localStorage.setItem(`email_draft_${activeConfig.id}`, content);
    toast.success("Draft saved successfully");
  };

  const handleConfirmSend = async (editedContent?: string, sendMode?: string, groupedEmails?: string[]) => {
    if (!activeConfig) return;
    setConfirmSending(true);

    try {
      const body: any = { config_id: activeConfig.id };
      if (editedContent) body.edited_content = editedContent;
      if (sendMode) body.send_mode = sendMode;
      if (groupedEmails && groupedEmails.length > 0) body.grouped_emails = groupedEmails;

      const { data, error } = await supabase.functions.invoke("trigger-email-send", { body });
      if (error) throw error;
      toast.success(data?.message || "Email sent successfully");
      localStorage.removeItem(`email_draft_${activeConfig.id}`);
      resetEditorState();
      fetchData();
    } catch (err) {
      toast.error("Failed to send: " + (err.message || "Unknown error"));
    } finally {
      setConfirmSending(false);
    }
  };

  if (!isSuperAdmin) {
    return (
      <div className="p-6 text-center text-muted-foreground">
        You do not have permission to access this page.
      </div>
    );
  }

  return (
    <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="mb-1 text-left text-3xl font-semibold">Email Notifications</h1>
          <p className="text-muted-foreground text-left">Configure and manage automated email notifications</p>
        </div>
        <Button variant="ghost" onClick={() => { setEditConfig(null); setModalOpen(true); }} className="gap-1.5 bg-transparent border-none shadow-none text-blue-500 hover:text-blue-800 hover:bg-transparent">
          <Plus className="h-4 w-4" />
          Add New Configuration
        </Button>
      </div>

      {/* Config Cards */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-foreground">Email Configurations</h2>
        {loading ? (
          <div className="text-sm text-muted-foreground py-4">Loading...</div>
        ) : configs.length === 0 ? (
          <div className="text-sm text-muted-foreground py-4">
            No email configurations yet. Create one to get started.
          </div>
        ) : (
          configs.map((config) => (
            <React.Fragment key={config.id}>
              <EmailConfigCard
                config={config}
                onEdit={(c) => { setEditConfig(c); setModalOpen(true); }}
                onDelete={(c) => setDeleteConfig(c)}
                onPreview={handleGenerateEmail}
                onSendNow={handleSendNow}
                onToggleActive={handleToggleActive}
                isSending={sendingId === config.id}
              />
              {/* Inline editor appears directly below the active config card */}
              {activeConfig?.id === config.id && (
                <InlineEmailEditor
                  onConfirmSend={handleConfirmSend}
                  onSaveDraft={handleSaveDraft}
                  onClose={resetEditorState}
                  previewData={previewData}
                  isSending={confirmSending}
                  isLoading={previewLoading}
                  configTitle={activeConfig?.title}
                  canSend={canSend}
                  draftContent={draftContent}
                />
              )}
            </React.Fragment>
          ))
        )}
      </div>

      {/* Slack Notification */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-foreground">Slack Notification</h2>
        <SlackNotificationCard />
      </div>

      {/* Send History */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-foreground">Send History</h2>
        <SendHistoryTable history={history} configMap={configMap} />
      </div>

      {/* Create/Edit Modal */}
      <EmailConfigModal
        open={modalOpen}
        onOpenChange={(open) => { setModalOpen(open); if (!open) setEditConfig(null); }}
        onSave={handleSave}
        editConfig={editConfig}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteConfig} onOpenChange={(open) => { if (!open) setDeleteConfig(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete email configuration?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete "{deleteConfig?.title}" and its send history.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default EmailNotifications;
