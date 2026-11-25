// @ts-nocheck
import React from "react";
import { format } from "date-fns";
import { Card, CardContent } from "@/components/ui/card";

interface NotificationCardProps {
  id: string;
  title: string;
  content: string;
  image_url?: string | null;
  published_at?: string | null;
  created_at: string;
  is_published?: boolean;
  isUnread?: boolean;
  onClick?: () => void;
}

const NotificationCard: React.FC<NotificationCardProps> = ({
  title,
  content,
  image_url,
  published_at,
  created_at,
  is_published,
  isUnread,
  onClick,
}) => {
  const displayDate = published_at || created_at;
  const stripped = content
    .replace(/<\/p>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .trim();
  const preview = stripped.length > 150 ? stripped.slice(0, 150) + "..." : stripped;

  const getStatus = () => {
    if (is_published) return null;
    if (published_at && new Date(published_at) > new Date()) return { label: "Scheduled", color: "bg-amber-100 text-amber-800" };
    return { label: "Draft", color: "bg-muted text-muted-foreground" };
  };
  const status = getStatus();

  return (
    <Card
      className="cursor-pointer hover:shadow-md transition-shadow overflow-hidden relative"
      onClick={onClick}
    >
      {isUnread && (
        <span className="absolute top-3 right-3 h-2.5 w-2.5 rounded-full bg-destructive z-10" />
      )}
      {image_url && (
        <div className="w-full h-48 overflow-hidden">
          <img src={image_url} alt={title} className="w-full h-full object-cover" />
        </div>
      )}
      <CardContent className="p-5">
        <div className="flex items-center gap-2 mb-1">
          <h3 className="font-semibold text-lg text-foreground">{title}</h3>
          {status && (
            <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded shrink-0 ${status.color}`}>
              {status.label}
            </span>
          )}
        </div>
        <p className="text-xs text-muted-foreground mb-2">
          {format(new Date(displayDate), "dd MMM yyyy h:mma")}
        </p>
        <p className="text-sm text-foreground/70 line-clamp-3 whitespace-pre-line">{preview}</p>
      </CardContent>
    </Card>
  );
};

export default NotificationCard;
