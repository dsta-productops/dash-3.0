// @ts-nocheck
import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Bell, Info, Plus, X, ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { format, isAfter, subDays } from "date-fns";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useIsMobile } from "@/hooks/use-mobile";
import CreateNotificationModal from "@/components/Notifications/CreateNotificationModal";
import { htmlToPlainPreview } from "@/components/Notifications/utils/htmlToPlainPreview";
import { getNotificationType, isNotificationVisible, getNotificationCTA } from "@/components/Notifications/notificationUtils";

const READ_IDS_KEY = "notifications_read_ids";
const TOOLTIP_DISMISSED_KEY = "notifications_tooltip_dismissed_id";

const getReadIds = (): string[] => {
  try {
    const stored = localStorage.getItem(READ_IDS_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
};

const markIdAsRead = (id: string) => {
  const ids = getReadIds();
  if (!ids.includes(id)) {
    ids.push(id);
    localStorage.setItem(READ_IDS_KEY, JSON.stringify(ids));
  }
};

const NotificationPopover: React.FC = () => {
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"all" | "unread">("all");
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const [readIds, setReadIds] = useState<string[]>(getReadIds);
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

  const fetchNotifications = async () => {
    const { data } = await supabase.
    from("announcements").
    select("id, title, content, published_at, created_at, category, visibility, metadata, target_user_id").
    eq("is_published", true).
    order("published_at", { ascending: false }).
    limit(20);

    if (data) {
      // Filter by visibility based on user role
      const visible = data.filter((n) => isNotificationVisible(n, isUXSC, activeRole, currentUserId, userCreatedAt));
      setNotifications(visible);
      const currentReadIds = getReadIds();

      if (visible.length > 0 && !currentReadIds.includes(visible[0].id)) {
        const dismissedId = localStorage.getItem(TOOLTIP_DISMISSED_KEY);
        if (visible[0].id !== dismissedId) {
          setShowTooltip(true);
        }
      }
    }
  };

  useEffect(() => {
    fetchNotifications();

    const channel = supabase.
    channel("announcements-changes").
    on("postgres_changes", { event: "*", schema: "public", table: "announcements" }, (payload) => {
      fetchNotifications();

      if (
      payload.eventType === "INSERT" && payload.new?.is_published ||
      payload.eventType === "UPDATE" && payload.new?.is_published && !payload.old?.is_published)
      {
        // Only auto-open if the notification is visible to this user
        const newNotif = payload.new;
        if (isNotificationVisible(newNotif, isUXSC, activeRole, currentUserId, userCreatedAt)) {
          setOpen(true);
        }
      }
    }).
    subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [isUXSC, activeRole, currentUserId, userCreatedAt]);

  useEffect(() => {
    const onStorage = () => setReadIds(getReadIds());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const handleNotificationClick = (id: string) => {
    markIdAsRead(id);
    setReadIds(getReadIds());
    setOpen(false);
    navigate(`/notifications/${id}`);
  };

  const handleOpen = (isOpen: boolean) => {
    setOpen(isOpen);
    if (isOpen) {
      setShowTooltip(false);
    }
  };

  const handleDismissTooltip = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowTooltip(false);
    if (notifications.length > 0) {
      localStorage.setItem(TOOLTIP_DISMISSED_KEY, notifications[0].id);
    }
  };

  const handleTooltipClick = () => {
    setShowTooltip(false);
    if (notifications.length > 0) {
      localStorage.setItem(TOOLTIP_DISMISSED_KEY, notifications[0].id);
      markIdAsRead(notifications[0].id);
      setReadIds(getReadIds());
      const cta = getNotificationCTA(notifications[0].metadata);
      if (cta) {
        navigate(cta.href);
      } else {
        navigate(`/notifications/${notifications[0].id}`);
      }
    }
  };

  const unreadCount = useMemo(() => {
    return notifications.filter((n) => !readIds.includes(n.id)).length;
  }, [notifications, readIds]);

  const hasUnread = unreadCount > 0;

  const displayedNotifications = useMemo(() => {
    if (activeTab === "unread") {
      return notifications.filter((n) => !readIds.includes(n.id));
    }
    return notifications;
  }, [notifications, activeTab, readIds]);

  const grouped = useMemo(() => {
    const now = new Date();
    const sevenDaysAgo = subDays(now, 7);
    const thirtyDaysAgo = subDays(now, 30);

    const last7: any[] = [];
    const last30: any[] = [];
    const older: any[] = [];

    displayedNotifications.forEach((n) => {
      const date = new Date(n.published_at || n.created_at);
      if (isAfter(date, sevenDaysAgo)) last7.push(n);else
      if (isAfter(date, thirtyDaysAgo)) last30.push(n);else
      older.push(n);
    });

    return { last7, last30, older };
  }, [displayedNotifications]);

  const renderCard = (n: any) => {
    const unread = !readIds.includes(n.id);
    const previewContent = htmlToPlainPreview(n.content, 120);
    const notifType = getNotificationType(n.category);
    const cta = getNotificationCTA(n.metadata);

    return (
      <div
        key={n.id}
        className="border-b border-border/50 p-4 hover:bg-muted/50 transition-colors cursor-pointer"
        onClick={() => handleNotificationClick(n.id)}>
        
        <div className="flex items-start justify-between mb-2">
          <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${notifType.className}`}>
            {notifType.label}
          </span>
          {unread &&
          <span className="h-2.5 w-2.5 rounded-full bg-destructive shrink-0 mt-0.5" />
          }
        </div>
        <div className="flex items-start gap-2 mb-1">
          <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
          <p className="text-sm font-semibold text-foreground">{n.title}</p>
        </div>
        <p className="text-xs text-foreground mb-2 ml-6 whitespace-pre-line break-words line-clamp-2">
          {previewContent}
        </p>
        <div className="ml-6 flex items-center justify-between">
          <p className="text-[10px] text-muted-foreground">
            {format(new Date(n.published_at || n.created_at), "dd MMM yyyy h:mma")}
          </p>
          {cta &&
          <button
            className="text-xs font-medium text-primary hover:text-blue-900 transition-colors"
            onClick={(e) => {
              e.stopPropagation();
              markIdAsRead(n.id);
              setReadIds(getReadIds());
              setOpen(false);
              navigate(cta.href);
            }}>
              {cta.label} →
            </button>
          }
        </div>
      </div>);

  };

  const renderGroup = (label: string, items: any[]) => {
    if (items.length === 0) return null;
    return (
      <div className="mb-4">
        <p className="text-xs font-medium text-muted-foreground mb-2">{label}</p>
        <div>{items.map(renderCard)}</div>
      </div>);

  };

  return (
    <>
      <div className="relative">
        <Popover open={open} onOpenChange={handleOpen}>
          <PopoverTrigger asChild>
            <button className="relative flex items-center justify-center w-9 h-9 rounded-full hover:bg-muted transition-colors">
              <Bell className="h-4 w-4 text-muted-foreground" />
              {hasUnread &&
              <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-destructive" />
              }
            </button>
          </PopoverTrigger>
          <PopoverContent align={isMobile ? "center" : "end"} collisionPadding={16} className="w-[calc(100vw-2rem)] sm:w-96 p-0">
          <div className="px-4 pt-4 pb-2 flex items-center justify-between">
            <h4 className="font-bold text-lg text-foreground">Notification Centre</h4>
            {isSuperAdmin &&
              <button
                className="flex items-center gap-1 text-xs font-medium text-primary hover:text-primary/80 transition-colors rounded-md px-2.5 py-1.5"
                onClick={() => {
                  setOpen(false);
                  setCreateModalOpen(true);
                }}>
                
                <Plus className="h-3.5 w-3.5" />
                New
              </button>
              }
          </div>

          <div className="flex items-center justify-between border-b border-border px-4">
            <div className="flex">
              <button
                  className={cn(
                    "pb-2 px-1 mr-4 text-sm font-medium border-b-2 transition-colors",
                    activeTab === "all" ?
                    "border-primary text-foreground" :
                    "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                  onClick={() => setActiveTab("all")}>
                  
                All
              </button>
              <button
                  className={cn(
                    "pb-2 px-1 text-sm font-medium border-b-2 transition-colors",
                    activeTab === "unread" ?
                    "border-primary text-foreground" :
                    "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                  onClick={() => setActiveTab("unread")}>
                  
                Unread
                {unreadCount > 0 &&
                  <span className="ml-1.5 inline-flex items-center justify-center h-4 min-w-4 px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] font-semibold leading-none">
                    {unreadCount}
                  </span>
                  }
              </button>
            </div>
            {unreadCount > 0 &&
              <button
                className="text-xs text-muted-foreground hover:text-foreground font-medium pb-2 transition-colors"
                onClick={() => {
                  const allIds = notifications.map((n: any) => n.id);
                  const updated = [...new Set([...readIds, ...allIds])];
                  localStorage.setItem(READ_IDS_KEY, JSON.stringify(updated));
                  setReadIds(updated);
                }}>
                
                Mark all as read
              </button>
              }
          </div>

          <div className="max-h-[400px] overflow-y-auto p-4">
            {displayedNotifications.length === 0 ?
              <p className="text-sm text-muted-foreground text-center py-6">
                {activeTab === "unread" ? "No unread notifications" : "No notifications yet"}
              </p> :

              <>
                {renderGroup("Last 7 days", grouped.last7)}
                {renderGroup("Last 30 days", grouped.last30)}
                {renderGroup("Older", grouped.older)}
              </>
              }
          </div>

          <div className="border-t border-border px-4 py-2.5 text-center">
            <button
                className="text-xs font-medium text-primary hover:text-primary/80 transition-colors"
                onClick={() => {
                  setOpen(false);
                  navigate("/notifications");
                }}>
                
              View All Notifications
            </button>
          </div>
        </PopoverContent>
        </Popover>

        {/* New notification tooltip */}
        {showTooltip && !open && notifications.length > 0 && (() => {
          const tooltipCta = getNotificationCTA(notifications[0].metadata);
          const ctaLabel = tooltipCta ? tooltipCta.label : "View notification";
          return (
            <div className="absolute top-full right-0 mt-2 w-72 z-50">
              <div
                className="relative bg-popover border border-border rounded-lg shadow-lg p-3 cursor-pointer hover:bg-muted/50 transition-colors"
                onClick={handleTooltipClick}>
                
                {/* Arrow */}
                <div className="absolute -top-2 right-3 w-4 h-4 bg-popover border-l border-t border-border rotate-45" />
                <div className="relative">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">New Notification</p>
                    <button
                      onClick={handleDismissTooltip}
                      className="shrink-0 p-0.5 rounded hover:bg-muted transition-colors">
                      
                      <X className="h-3 w-3 text-muted-foreground" />
                    </button>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Info className="h-7 w-7 text-primary shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-foreground line-clamp-1 mb-1">{notifications[0].title}</p>
                      <p className="text-xs text-muted-foreground line-clamp-2 mb-2">
                        {htmlToPlainPreview(notifications[0].content, 80)}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs font-medium text-primary text-right">
                    {ctaLabel} →
                  </p>
                </div>
              </div>
            </div>);

        })()}
      </div>

      <CreateNotificationModal
        open={createModalOpen}
        onOpenChange={setCreateModalOpen}
        announcement={null}
        onSaved={fetchNotifications} />
      
    </>);

};

export default NotificationPopover;