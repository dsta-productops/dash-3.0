// @ts-nocheck
import React, { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Plus, Pencil, Trash2, ArrowRight } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import BackButton from "@/components/ui/BackButton";
import CreateNotificationModal from "@/components/Notifications/CreateNotificationModal";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle } from
"@/components/ui/alert-dialog";
import { toast } from "sonner";
import { getNotificationType, isNotificationVisible, getNotificationCTA } from "@/components/Notifications/notificationUtils";

const READ_IDS_KEY = "notifications_read_ids";

const getReadIds = (): string[] => {
  try {
    const stored = localStorage.getItem(READ_IDS_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
};

const groupNotificationsByTime = (notifications: any[]) => {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const last7Start = new Date(todayStart);
  last7Start.setDate(last7Start.getDate() - 7);
  const last30Start = new Date(todayStart);
  last30Start.setDate(last30Start.getDate() - 30);

  const groups: {label: string;items: any[];}[] = [
  { label: "Last 7 Days", items: [] },
  { label: "Last 30 Days", items: [] },
  { label: "Older", items: [] }];

  notifications.forEach((n) => {
    const date = new Date(n.published_at || n.created_at);
    if (date >= last7Start) {
      groups[0].items.push(n);
    } else if (date >= last30Start) {
      groups[1].items.push(n);
    } else {
      groups[2].items.push(n);
    }
  });

  return groups.filter((g) => g.items.length > 0);
};

const PAGE_SIZE = 10;

const Notifications: React.FC = () => {
  const { id: routeId } = useParams();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [selectedId, setSelectedId] = useState<string | null>(routeId || null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [typeFilter, setTypeFilter] = useState<"all" | "project" | "general">("all");
  const navigate = useNavigate();
  const { isSuperAdmin, isUXSC, activeRole, supabaseUser } = useAuth();
  const isMobile = useIsMobile();
  const currentUserId = supabaseUser?.id;
  const [userCreatedAt, setUserCreatedAt] = useState<string | undefined>();

  // Fetch user's profile created_at
  useEffect(() => {
    const fetchUserCreatedAt = async () => {
      if (!currentUserId) return;
      const { data } = await supabase.from("profiles").select("created_at").eq("id", currentUserId).maybeSingle();
      if (data?.created_at) setUserCreatedAt(data.created_at);
    };
    fetchUserCreatedAt();
  }, [currentUserId]);

  const [readIds, setReadIds] = useState<string[]>(getReadIds());
  const isUnread = (n: any) => !readIds.includes(n.id);

  const markAsRead = (id: string) => {
    setReadIds((prev) => {
      if (prev.includes(id)) return prev;
      const updated = [...prev, id];
      localStorage.setItem(READ_IDS_KEY, JSON.stringify(updated));
      return updated;
    });
  };

  const filteredNotifications = useMemo(() => {
    // First filter by visibility based on user role
    const visibleNotifs = notifications.filter((n) => isNotificationVisible(n, isUXSC, activeRole, currentUserId, userCreatedAt));
    
    if (typeFilter === "all") return visibleNotifs;
    if (typeFilter === "project") return visibleNotifs.filter((n) => n.category === "project");
    return visibleNotifs.filter((n) => n.category !== "project");
  }, [notifications, typeFilter, isUXSC, activeRole, currentUserId, userCreatedAt]);

  const visibleNotifications = useMemo(() => filteredNotifications.slice(0, visibleCount), [filteredNotifications, visibleCount]);
  const grouped = useMemo(() => groupNotificationsByTime(visibleNotifications), [visibleNotifications]);
  const hasMore = visibleCount < filteredNotifications.length;

  const selectedNotification = useMemo(() => {
    if (!selectedId) return null;
    return notifications.find((n) => n.id === selectedId) || null;
  }, [notifications, selectedId]);

  const fetchData = async () => {
    setLoading(true);
    let query = supabase.from("announcements").select("*");
    if (!isSuperAdmin) {
      query = query.eq("is_published", true);
    }
    const { data } = await query.order("created_at", { ascending: false });
    if (data) {
      setNotifications(data);
      // Auto-select first visible notification if none selected (desktop only)
      if (!isMobile && !selectedId) {
        const visible = data.filter((n) => isNotificationVisible(n, isUXSC, activeRole, currentUserId));
        if (visible.length > 0) {
          setSelectedId(visible[0].id);
          markAsRead(visible[0].id);
        }
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Sync route param
  useEffect(() => {
    if (routeId) {
      setSelectedId(routeId);
      markAsRead(routeId);
    }
  }, [routeId]);

  const handleSelect = (id: string) => {
    if (isMobile) {
      markAsRead(id);
      navigate(`/notifications/${id}`);
      return;
    }
    setSelectedId(id);
    markAsRead(id);
    navigate(`/notifications/${id}`, { replace: true });
  };

  const handleDelete = async () => {
    if (!selectedId) return;
    setDeleting(true);
    const { error } = await supabase.from("announcements").delete().eq("id", selectedId);
    setDeleting(false);
    if (error) {
      toast.error("Failed to delete notification");
      return;
    }
    toast.success("Notification deleted");
    setDeleteDialogOpen(false);
    setSelectedId(null);
    fetchData();
  };

  const stripped = (html: string) =>
  html.
  replace(/<\/p>/gi, "\n").
  replace(/<br\s*\/?>/gi, "\n").
  replace(/<[^>]*>/g, "").
  trim();

  const getStatus = (n: any) => {
    if (n.is_published) return null;
    if (n.published_at && new Date(n.published_at) > new Date()) return { label: "Scheduled", color: "bg-amber-100 text-amber-800" };
    return { label: "Draft", color: "bg-muted text-muted-foreground" };
  };

  // Notification list content (shared between mobile and desktop)
  const notificationList = (
    <>
      {grouped.map((group) =>
        <div key={group.label} className="mb-4">
          <h2 className="text-xs font-medium text-muted-foreground mb-2 px-2">{group.label}</h2>
          {group.items.map((a) => {
            const unread = isUnread(a);
            const active = !isMobile && a.id === selectedId;
            const status = getStatus(a);
            const preview = stripped(a.content);
            const notifType = getNotificationType(a.category);
            const cta = getNotificationCTA(a.metadata);

            return (
              <button
                key={a.id}
                onClick={() => handleSelect(a.id)}
                className={cn("w-full text-left px-3 py-3 transition-colors relative rounded-none border-b border-border/50",
                  active
                    ? "bg-blue-50"
                    : "hover:bg-gray-100"
                )}>
                {unread &&
                  <span className="absolute top-3 right-3 h-2 w-2 rounded-full bg-destructive" />
                }
                <div className="flex items-center gap-2 mb-0.5 pr-5">
                  <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full shrink-0 ${notifType.className}`}>
                    {notifType.label}
                  </span>
                  <p className={cn("text-sm font-semibold truncate", active ? "text-primary" : "text-foreground")}>
                    {a.title}
                  </p>
                  {status &&
                    <span className={`text-[9px] font-medium px-1.5 py-0.5 rounded shrink-0 ${status.color}`}>
                      {status.label}
                    </span>
                  }
                </div>
                <p className="text-xs text-muted-foreground mb-1">
                  {format(new Date(a.published_at || a.created_at), "dd MMM yyyy h:mma")}
                </p>
                <p className="text-xs text-foreground/60 line-clamp-2">{preview.slice(0, 100)}</p>
                {cta && (
                  <div className="mt-1.5 flex justify-end">
                    <span
                      className="inline-flex items-center gap-1 text-[10px] font-medium text-primary px-2 py-0.5 rounded-md bg-primary/5"
                    >
                      {cta.label}
                      <ArrowRight className="h-3 w-3" />
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}
      {hasMore &&
        <div className="flex justify-center py-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}>
            Show more
          </Button>
        </div>
      }
    </>
  );

  const selectedNotifType = selectedNotification ? getNotificationType(selectedNotification.category) : null;
  const selectedCTA = selectedNotification ? getNotificationCTA(selectedNotification.metadata) : null;

  return (
    <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-semibold">Notification Centre</h1>
        {isSuperAdmin &&
        <Button onClick={() => setCreateModalOpen(true)} size="sm" variant="ghost" className="gap-1 text-primary hover:text-primary/80 hover:bg-transparent">
            <Plus className="h-4 w-4" /> New Notification
          </Button>
        }
      </div>

      {/* Type filter pills */}
      <div className="flex gap-2 mb-4">
        {(["all", "project", "general"] as const).map((filter) => (
          <button
            key={filter}
            onClick={() => { setTypeFilter(filter); setVisibleCount(PAGE_SIZE); }}
            className={cn(
              "px-3 py-1.5 rounded-full text-xs font-medium transition-colors border",
              typeFilter === filter
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background text-foreground border-border hover:bg-muted"
            )}
          >
            {filter === "all" ? "All" : filter === "project" ? "Project" : "General"}
          </button>
        ))}
      </div>

      {loading ?
      <p className="text-muted-foreground">Loading...</p> :
      filteredNotifications.length === 0 ?
      <p className="text-muted-foreground">No notifications yet.</p> :

      isMobile && routeId && selectedNotification ? (
        /* Mobile: detail view */
        <div>
          <BackButton onClick={() => navigate("/notifications")} label="Back to Notifications" />
          <div className="bg-background rounded-lg p-4 mt-4 relative">
            {isSuperAdmin && selectedNotification.category !== "project" &&
              <div className="absolute top-4 right-4 flex items-center gap-1">
                <button
                  className="flex items-center text-sm font-medium text-primary hover:text-primary/80 transition-colors rounded-md p-1.5 hover:bg-muted"
                  onClick={() => setEditModalOpen(true)}>
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  className="flex items-center text-sm font-medium text-destructive hover:text-destructive/80 transition-colors rounded-md p-1.5 hover:bg-muted"
                  onClick={() => setDeleteDialogOpen(true)}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            }
            {selectedNotification.image_url &&
              <div className="w-full h-64 rounded-lg overflow-hidden mb-6">
                <img src={selectedNotification.image_url} alt={selectedNotification.title} className="w-full h-full object-cover" />
              </div>
            }
            <div className="flex items-center gap-2 mb-2 pr-16">
              {selectedNotifType && (
                <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full shrink-0 ${selectedNotifType.className}`}>
                  {selectedNotifType.label}
                </span>
              )}
              <h1 className="text-2xl font-bold">{selectedNotification.title}</h1>
            </div>
            <p className="text-sm text-muted-foreground mb-6">
              {format(new Date(selectedNotification.published_at || selectedNotification.created_at), "dd MMM yyyy h:mma")}
            </p>
            <hr className="border-border mb-6" />
            <div className="prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: selectedNotification.content }} />
            {selectedCTA && (
              <div className="mt-6">
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => navigate(selectedCTA.href)}
                >
                  {selectedCTA.label}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
          </div>
        </div>
      ) : isMobile ? (
        /* Mobile: full-width list only */
        <div className="space-y-1">
          {notificationList}
        </div>
      ) : (
        /* Desktop: split layout */
        <div className="flex gap-6 min-h-[60vh]">
          {/* Left panel - 1/3 notification list */}
          <div className="w-1/3 shrink-0 overflow-y-auto max-h-[75vh] pr-1 space-y-1">
            {notificationList}
          </div>

          {/* Right panel - 2/3 notification detail */}
          <div className="flex-1 overflow-y-auto max-h-[75vh] bg-background rounded-lg border border-border p-6">
            {selectedNotification ?
          <div className="relative">
                {isSuperAdmin && selectedNotification.category !== "project" &&
            <div className="absolute top-0 right-0 flex items-center gap-1">
                    <button
                className="flex items-center text-sm font-medium text-primary hover:text-primary/80 transition-colors rounded-md p-1.5 hover:bg-muted"
                onClick={() => setEditModalOpen(true)}>
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                className="flex items-center text-sm font-medium text-destructive hover:text-destructive/80 transition-colors rounded-md p-1.5 hover:bg-muted"
                onClick={() => setDeleteDialogOpen(true)}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
            }

                {selectedNotification.image_url &&
            <div className="w-full h-64 sm:h-80 rounded-lg overflow-hidden mb-6">
                    <img
                src={selectedNotification.image_url}
                alt={selectedNotification.title}
                className="w-full h-full object-cover" />
                  </div>
            }

                <div className="flex items-center gap-2 mb-2 pr-20">
                  {selectedNotifType && (
                    <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full shrink-0 ${selectedNotifType.className}`}>
                      {selectedNotifType.label}
                    </span>
                  )}
                  <h1 className="text-2xl font-bold">{selectedNotification.title}</h1>
                </div>
                <p className="text-sm text-muted-foreground mb-6">
                  {format(new Date(selectedNotification.published_at || selectedNotification.created_at), "dd MMM yyyy h:mma")}
                </p>
                <hr className="border-border mb-6" />
                <div className="prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: selectedNotification.content }} />
                {selectedCTA && (
                  <div className="mt-6">
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5 text-blue-500 border-blue-500 hover:bg-blue-50 hover:text-blue-600"
                      onClick={() => navigate(selectedCTA.href)}
                    >
                      {selectedCTA.label}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </div> :

          <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
                Select a notification to view
              </div>
          }
          </div>
        </div>
      )}

      <CreateNotificationModal
        open={createModalOpen || editModalOpen}
        onOpenChange={(open) => {
          if (!open) {
            setCreateModalOpen(false);
            setEditModalOpen(false);
          }
        }}
        announcement={editModalOpen ? selectedNotification : null}
        onSaved={fetchData} />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Notification</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{selectedNotification?.title}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Notifications;
