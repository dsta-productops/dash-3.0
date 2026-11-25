// @ts-nocheck
import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { Pencil, Trash2, ArrowRight } from "lucide-react";
import BackButton from "@/components/ui/BackButton";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import CreateNotificationModal from "@/components/Notifications/CreateNotificationModal";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { getNotificationType, getNotificationCTA } from "@/components/Notifications/notificationUtils";

const READ_IDS_KEY = "notifications_read_ids";

const markIdAsRead = (id: string) => {
  try {
    const stored = localStorage.getItem(READ_IDS_KEY);
    const ids: string[] = stored ? JSON.parse(stored) : [];
    if (!ids.includes(id)) {
      ids.push(id);
      localStorage.setItem(READ_IDS_KEY, JSON.stringify(ids));
    }
  } catch {
    localStorage.setItem(READ_IDS_KEY, JSON.stringify([id]));
  }
};

const NotificationDetail: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isSuperAdmin } = useAuth();
  const [notification, setNotification] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchData = async () => {
    let query = supabase
      .from("announcements")
      .select("*")
      .eq("id", id);

    if (!isSuperAdmin) {
      query = query.eq("is_published", true);
    }

    const { data } = await query.single();
    if (data) setNotification(data);
    setLoading(false);
  };

  const handleDelete = async () => {
    setDeleting(true);
    const { error } = await supabase.from("announcements").delete().eq("id", id);
    setDeleting(false);
    if (error) {
      toast.error("Failed to delete notification");
      return;
    }
    toast.success("Notification deleted");
    navigate("/notifications");
  };

  useEffect(() => {
    fetchData();
  }, [id]);

  useEffect(() => {
    if (id) {
      markIdAsRead(id);
    }
  }, [id]);

  if (loading) return <div className="container max-w-3xl mx-auto px-4 py-8">Loading...</div>;
  if (!notification) return <div className="container max-w-3xl mx-auto px-4 py-8">Notification not found.</div>;

  const notifType = getNotificationType(notification.category);
  const cta = getNotificationCTA(notification.metadata);

  return (
    <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-semibold">Notification Centre</h1>
      </div>
      <BackButton onClick={() => navigate("/notifications")} label="Back to Notifications" />

      <div className="bg-background rounded-lg p-6 mt-4 relative">
      {isSuperAdmin && notification.category !== "project" && (
        <div className="absolute top-4 right-4 flex items-center gap-1">
          <button
            className="flex items-center text-sm font-medium text-primary hover:text-primary/80 transition-colors rounded-md p-1.5 hover:bg-muted"
            onClick={() => setEditModalOpen(true)}
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            className="flex items-center text-sm font-medium text-destructive hover:text-destructive/80 transition-colors rounded-md p-1.5 hover:bg-muted"
            onClick={() => setDeleteDialogOpen(true)}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      )}
      {notification.image_url && (
        <div className="w-full h-64 sm:h-80 rounded-lg overflow-hidden mb-6">
          <img
            src={notification.image_url}
            alt={notification.title}
            className="w-full h-full object-cover"
          />
        </div>
      )}

      <div className="flex items-center gap-2 mb-2">
        <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full shrink-0 ${notifType.className}`}>
          {notifType.label}
        </span>
        <h1 className="text-2xl font-bold">{notification.title}</h1>
      </div>
      <p className="text-sm text-muted-foreground mb-6">
        {format(new Date(notification.published_at || notification.created_at), "dd MMM yyyy h:mma")}
      </p>
      <hr className="border-border mb-6" />

      <div className="prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: notification.content }} />

      {cta && (
        <div className="mt-6">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => navigate(cta.href)}
          >
            {cta.label}
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}

      <CreateNotificationModal
        open={editModalOpen}
        onOpenChange={setEditModalOpen}
        announcement={notification}
        onSaved={fetchData}
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Notification</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{notification.title}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      </div>
    </div>
  );
};

export default NotificationDetail;