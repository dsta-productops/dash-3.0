// @ts-nocheck
import React, { useState } from "react";
import { ChevronRight, ChevronDown, GripVertical, FileText, FolderOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Article {
  id: string;
  title: string;
  parent_id: string | null;
  order_index: number;
  is_published: boolean;
}

interface HelpArticleTreeProps {
  articles: Article[];
  onRefresh: () => void;
  onEditArticle: (articleId: string) => void;
}

const HelpArticleTree: React.FC<HelpArticleTreeProps> = ({ articles, onRefresh, onEditArticle }) => {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [dragOverRoot, setDragOverRoot] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const getChildren = (parentId: string | null) =>
    articles
      .filter((a) => a.parent_id === parentId)
      .sort((a, b) => a.order_index - b.order_index);

  const hasChildren = (id: string) => articles.some((a) => a.parent_id === id);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  // Get all descendants of an article (to prevent cycles)
  const getDescendantIds = (id: string): string[] => {
    const children = articles.filter((a) => a.parent_id === id);
    return children.flatMap((c) => [c.id, ...getDescendantIds(c.id)]);
  };

  const handleDragStart = (e: React.DragEvent, articleId: string) => {
    e.dataTransfer.setData("articleId", articleId);
    setDraggingId(articleId);
  };

  const handleDragEnd = () => {
    setDraggingId(null);
    setDragOverId(null);
    setDragOverRoot(false);
  };

  const handleDrop = async (e: React.DragEvent, targetParentId: string | null) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverId(null);
    setDragOverRoot(false);

    const articleId = e.dataTransfer.getData("articleId");
    if (!articleId || articleId === targetParentId) return;

    // Prevent dropping onto self or descendants
    if (targetParentId) {
      const descendantIds = getDescendantIds(articleId);
      if (descendantIds.includes(targetParentId)) {
        toast.error("Cannot move an article into its own descendant");
        return;
      }
    }

    const siblings = getChildren(targetParentId);
    const newOrderIndex = siblings.length > 0 ? Math.max(...siblings.map((s) => s.order_index)) + 1 : 0;

    const { error } = await supabase
      .from("help_articles")
      .update({ parent_id: targetParentId, order_index: newOrderIndex })
      .eq("id", articleId);

    if (error) {
      toast.error("Failed to move article");
      return;
    }

    toast.success("Article moved");
    onRefresh();
  };

  const handleDragOver = (e: React.DragEvent, targetId: string | null) => {
    e.preventDefault();
    e.stopPropagation();
    if (targetId) {
      setDragOverId(targetId);
      setDragOverRoot(false);
    } else {
      setDragOverId(null);
      setDragOverRoot(true);
    }
  };

  const renderArticle = (article: Article, depth: number) => {
    const children = getChildren(article.id);
    const isExpanded = expandedIds.has(article.id);
    const isDragOver = dragOverId === article.id;
    const isDragging = draggingId === article.id;

    return (
      <div key={article.id}>
        <div
          className={`flex items-center gap-2 py-1.5 px-2 rounded-md cursor-pointer transition-colors group
            ${isDragOver ? "bg-primary/10 ring-1 ring-primary/30" : "hover:bg-muted/50"}
            ${isDragging ? "opacity-40" : ""}`}
          style={{ paddingLeft: `${depth * 24 + 8}px` }}
          draggable
          onDragStart={(e) => handleDragStart(e, article.id)}
          onDragEnd={handleDragEnd}
          onDragOver={(e) => handleDragOver(e, article.id)}
          onDragLeave={() => setDragOverId(null)}
          onDrop={(e) => handleDrop(e, article.id)}
          onClick={() => onEditArticle(article.id)}
        >
          <GripVertical className="h-3.5 w-3.5 text-muted-foreground/50 shrink-0 cursor-grab" />

          {children.length > 0 ? (
            <button
              className="shrink-0 p-0.5"
              onClick={(e) => {
                e.stopPropagation();
                toggleExpand(article.id);
              }}
            >
              {isExpanded ? (
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
              )}
            </button>
          ) : (
            <span className="w-5" />
          )}

          {children.length > 0 ? (
            <FolderOpen className="h-3.5 w-3.5 text-primary shrink-0" />
          ) : (
            <FileText className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          )}

          <span className="text-sm font-medium text-foreground truncate flex-1">
            {article.title}
          </span>

          {!article.is_published && (
            <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">Draft</span>
          )}

          {children.length > 0 && (
            <span className="text-[10px] text-muted-foreground">{children.length}</span>
          )}
        </div>

        {isExpanded && children.map((child) => renderArticle(child, depth + 1))}
      </div>
    );
  };

  const rootArticles = getChildren(null);

  return (
    <div
      className="border rounded-lg bg-card p-3 space-y-0.5"
      onDragOver={(e) => handleDragOver(e, null)}
      onDragLeave={() => setDragOverRoot(false)}
      onDrop={(e) => handleDrop(e, null)}
    >
      <div className={`text-xs font-medium text-muted-foreground mb-2 px-2 py-1 rounded ${dragOverRoot ? "bg-primary/10" : ""}`}>
        Article Structure — drag to reorder or nest
      </div>
      {rootArticles.length === 0 ? (
        <p className="text-sm text-muted-foreground px-2">No articles yet.</p>
      ) : (
        rootArticles.map((article) => renderArticle(article, 0))
      )}
    </div>
  );
};

export default HelpArticleTree;
