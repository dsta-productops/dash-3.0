// @ts-nocheck
import React from "react";
import { EyeOff, FolderOpen } from "lucide-react";

interface HelpArticleCardProps {
  article: {
    id: string;
    title: string;
    content: string;
    description?: string | null;
    category: string;
    is_published: boolean;
    updated_at: string;
    cover_image_url?: string | null;
  };
  isSuperAdmin: boolean;
  childCount?: number;
  breadcrumb?: string;
  onClick: () => void;
}

const HelpArticleCard: React.FC<HelpArticleCardProps> = ({ article, isSuperAdmin, childCount = 0, breadcrumb, onClick }) => {
  const imgMatch = article.content.match(/<img[^>]+src=["']([^"']+)["']/);
  const thumbnailUrl = article.cover_image_url || (imgMatch ? imgMatch[1] : null);

  const plainText = article.description || article.content
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .trim();
  const preview = plainText.length > 200 ? plainText.slice(0, 200) + "..." : plainText;

  return (
    <div className="cursor-pointer group" onClick={onClick}>
      {/* Thumbnail */}
      <div className="w-full aspect-[16/9] rounded-xl bg-muted overflow-hidden mb-3 relative">
        {thumbnailUrl ? (
          <img
            src={thumbnailUrl}
            alt={article.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-muted to-muted/60" />
        )}
        {childCount > 0 && (
          <div className="absolute bottom-2 right-2 flex items-center gap-1 bg-background/80 backdrop-blur-sm text-foreground text-xs font-medium px-2 py-1 rounded-md">
            <FolderOpen className="h-3 w-3" />
            {childCount}
          </div>
        )}
      </div>

      {/* Title & description */}
      <div className="px-1">
        {breadcrumb && (
          <p className="text-[11px] text-muted-foreground mb-0.5 truncate">{breadcrumb}</p>
        )}
        <div className="flex items-start gap-2">
          <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-1">
            {article.title}
          </h3>
          {isSuperAdmin && !article.is_published && (
            <EyeOff className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" title="Draft" />
          )}
        </div>
        <p className="text-sm text-muted-foreground mt-1 line-clamp-3">{preview}</p>
      </div>
    </div>
  );
};

export default HelpArticleCard;
