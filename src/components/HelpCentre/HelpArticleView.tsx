// @ts-nocheck
import React, { useEffect, useRef } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Pencil, Trash2, ChevronRight, ChevronLeft } from "lucide-react";
import { format } from "date-fns";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import HelpArticleCard from "./HelpArticleCard";

interface HelpArticle {
  id: string;
  title: string;
  content: string;
  category: string;
  is_published: boolean;
  updated_at: string;
  created_at: string;
  description?: string | null;
  parent_id?: string | null;
  cover_image_url?: string | null;
  order_index?: number;
  line_spacing?: string;
}

interface HelpArticleViewProps {
  article: HelpArticle;
  isSuperAdmin: boolean;
  onEdit: () => void;
  onDelete: () => void;
  breadcrumbs?: { id: string | null; title: string }[];
  onNavigate?: (articleId: string | null) => void;
  childArticles?: HelpArticle[];
  allArticles?: HelpArticle[];
  onRefresh?: () => void;
  siblingArticles?: HelpArticle[];
}

const HelpArticleView: React.FC<HelpArticleViewProps> = ({
  article,
  isSuperAdmin,
  onEdit,
  onDelete,
  breadcrumbs = [],
  onNavigate,
  childArticles = [],
  allArticles = [],
  onRefresh,
  siblingArticles = [],
}) => {
  const articleContentRef = useRef<HTMLDivElement | null>(null);
  const getChildCount = (id: string) => allArticles.filter((a) => a.parent_id === id).length;
  const isParent = childArticles.length > 0;

  const plainDescription = article.description || article.content
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .trim();

  useEffect(() => {
    const container = articleContentRef.current;
    if (!container) return;

    const tables = Array.from(container.querySelectorAll("table"));

    tables.forEach((table) => {
      const parent = table.parentElement;
      if (!parent) return;

      if (parent.dataset.tableScrollWrapper === "true") return;

      const wrapper = document.createElement("div");
      wrapper.dataset.tableScrollWrapper = "true";
      wrapper.className = "my-4 w-full max-w-full overflow-x-auto overscroll-x-contain rounded-md";

      parent.insertBefore(wrapper, table);
      wrapper.appendChild(table);
    });
  }, [article.content]);

  const handleDragEnd = async (result: any) => {
    if (!result.destination || result.source.index === result.destination.index) return;

    const reordered = Array.from(childArticles);
    const [moved] = reordered.splice(result.source.index, 1);
    reordered.splice(result.destination.index, 0, moved);

    // Update order_index in DB
    const updates = reordered.map((child, idx) =>
      supabase.from("help_articles").update({ order_index: idx }).eq("id", child.id)
    );

    const results = await Promise.all(updates);
    const hasError = results.some((r) => r.error);
    if (hasError) {
      toast.error("Failed to reorder articles");
    } else {
      toast.success("Articles reordered");
    }
    onRefresh?.();
  };

  return (
    <div className="min-w-0 w-full">
      {/* Breadcrumbs */}
      {breadcrumbs.length > 0 && (
        <nav className="flex items-center gap-1 text-sm text-muted-foreground mb-4 flex-wrap">
          {breadcrumbs.map((crumb, i) => (
            <React.Fragment key={crumb.id ?? "root"}>
              {i > 0 && <ChevronRight className="h-3 w-3 shrink-0" />}
              <button
                className="hover:text-primary transition-colors"
                onClick={() => onNavigate?.(crumb.id)}
              >
                {crumb.title}
              </button>
            </React.Fragment>
          ))}
          <ChevronRight className="h-3 w-3 shrink-0" />
          <span className="text-foreground font-medium">{article.title}</span>
        </nav>
      )}

      {isParent ? (
        <>
          <div className="mb-8 mt-12">
            <div className="flex items-center gap-2 mb-2 relative">
              <h1 className="text-2xl font-bold text-foreground">{article.title}</h1>
              {isSuperAdmin && (
                <div className="absolute right-0 flex gap-1">
                  <Button variant="ghost" size="icon" onClick={onEdit} className="h-8 w-8 text-muted-foreground hover:text-foreground">
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={onDelete} className="h-8 w-8 text-destructive hover:text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>
            {!article.is_published && (
              <Badge variant="outline" className="text-xs mb-2">Draft</Badge>
            )}
            <p className="text-gray-700 max-w-2xl line-clamp-3 min-h-[4.5em]">{plainDescription || "\u00A0"}</p>
          </div>

          {/* Previous / Next parent article navigation */}
          {(() => {
            const parentArticles = allArticles
              .filter((a) => a.parent_id === null || a.parent_id === undefined)
              .sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0));
            if (parentArticles.length <= 1) return null;
            const currentIndex = parentArticles.findIndex((a) => a.id === article.id);
            const prevArticle = currentIndex > 0 ? parentArticles[currentIndex - 1] : null;
            const nextArticle = currentIndex < parentArticles.length - 1 ? parentArticles[currentIndex + 1] : null;
            if (!prevArticle && !nextArticle) return null;
            return (
              <div className="flex items-center justify-between mb-6 w-full">
                {prevArticle ? (
                  <button
                    onClick={() => { onNavigate?.(prevArticle.id); document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' }); }}
                    className="flex items-center gap-2 transition-colors text-left group"
                  >
                    <div className="h-8 w-8 rounded-full bg-blue-100 group-hover:bg-blue-200 flex items-center justify-center shrink-0 transition-colors">
                      <ChevronLeft className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs text-muted-foreground group-hover:text-gray-800">Previous</div>
                      <div className="text-sm font-medium text-blue-600 group-hover:text-blue-800 sm:truncate break-words max-w-[40vw] sm:max-w-none">{prevArticle.title}</div>
                    </div>
                  </button>
                ) : <div />}
                {nextArticle ? (
                  <button
                    onClick={() => { onNavigate?.(nextArticle.id); document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' }); }}
                    className="flex items-center gap-2 transition-colors text-right ml-auto group"
                  >
                    <div className="min-w-0">
                      <div className="text-xs text-muted-foreground group-hover:text-gray-800">Next</div>
                      <div className="text-sm font-medium text-blue-600 group-hover:text-blue-800 sm:truncate break-words max-w-[40vw] sm:max-w-none">{nextArticle.title}</div>
                    </div>
                    <div className="h-8 w-8 rounded-full bg-blue-100 group-hover:bg-blue-200 flex items-center justify-center shrink-0 transition-colors">
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </button>
                ) : <div />}
              </div>
            );
          })()}

          {/* Child articles grid - draggable for superadmins */}
          {isSuperAdmin ? (
            <DragDropContext onDragEnd={handleDragEnd}>
              <Droppable droppableId="child-articles" direction="horizontal">
                {(provided) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
                  >
                    {childArticles.map((child, index) => (
                      <Draggable key={child.id} draggableId={child.id} index={index}>
                        {(provided, snapshot) => (
                          <div
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            {...provided.dragHandleProps}
                            className={snapshot.isDragging ? "opacity-70" : ""}
                          >
                            <HelpArticleCard
                              article={child}
                              isSuperAdmin={isSuperAdmin}
                              childCount={getChildCount(child.id)}
                              onClick={() => onNavigate?.(child.id)}
                            />
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </DragDropContext>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {childArticles.map((child) => (
                <HelpArticleCard
                  key={child.id}
                  article={child}
                  isSuperAdmin={isSuperAdmin}
                  childCount={getChildCount(child.id)}
                  onClick={() => onNavigate?.(child.id)}
                />
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h1 className="text-2xl font-bold text-foreground">{article.title}</h1>
              <div className="flex items-center gap-2 mt-2">
                <Badge variant="secondary" className="capitalize text-xs">
                  {article.category.replace("-", " ")}
                </Badge>
                {!article.is_published && (
                  <Badge variant="outline" className="text-xs">Draft</Badge>
                )}
                <span className="text-xs text-muted-foreground">
                  Updated {format(new Date(article.updated_at), "dd MMM yyyy")}
                </span>
              </div>
            </div>
            {isSuperAdmin && (
              <div className="flex gap-1 shrink-0">
                <Button variant="ghost" size="icon" onClick={onEdit} className="h-8 w-8 text-muted-foreground hover:text-foreground">
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" onClick={onDelete} className="h-8 w-8 text-destructive hover:text-destructive">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>

          <div
            ref={articleContentRef}
            className="prose prose-sm max-w-none w-full min-w-0 overflow-x-hidden bg-card border rounded-lg p-6
              [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded
              [&_a]:text-primary [&_a]:underline
              [&_table]:w-full [&_table]:min-w-full [&_table]:border-collapse [&_table]:border [&_table]:border-border
              [&_th]:border [&_th]:border-border [&_th]:bg-muted [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:font-semibold [&_th]:text-sm [&_th]:break-words
              [&_td]:border [&_td]:border-border [&_td]:px-3 [&_td]:py-2 [&_td]:text-sm [&_td]:break-words
              [&_tr:nth-child(even)]:bg-muted/30
              [&_ul]:my-1 [&_ol]:my-1 [&_li]:my-0 [&_li]:py-0
              [&_p]:my-1 [&_p:empty]:min-h-[1em] [&_p:empty]:before:content-['\00a0'] [&_h1]:mb-2 [&_h2]:mb-2 [&_h3]:mb-2"
            style={{
              lineHeight: article.line_spacing === 'compact' ? 1.4 : article.line_spacing === 'relaxed' ? 1.8 : article.line_spacing === 'loose' ? 2.2 : 1.6,
            }}
            dangerouslySetInnerHTML={{ __html: article.content }}
          />

          {/* Previous / Next navigation for child articles */}
          {siblingArticles.length > 1 && (() => {
            const currentIndex = siblingArticles.findIndex((a) => a.id === article.id);
            const prevArticle = currentIndex > 0 ? siblingArticles[currentIndex - 1] : null;
            const nextArticle = currentIndex < siblingArticles.length - 1 ? siblingArticles[currentIndex + 1] : null;
            return (
              <div className="flex items-center justify-between mt-8 w-full">
                {prevArticle ? (
                  <button
                    onClick={() => { onNavigate?.(prevArticle.id); document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' }); }}
                    className="flex items-center gap-2 transition-colors text-left group"
                  >
                    <div className="h-8 w-8 rounded-full bg-blue-100 group-hover:bg-blue-200 flex items-center justify-center shrink-0 transition-colors">
                      <ChevronLeft className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs text-muted-foreground group-hover:text-gray-800">Previous</div>
                      <div className="text-sm font-medium text-blue-600 group-hover:text-blue-800 sm:truncate break-words max-w-[40vw] sm:max-w-none">{prevArticle.title}</div>
                    </div>
                  </button>
                ) : <div />}
                {nextArticle ? (
                  <button
                    onClick={() => { onNavigate?.(nextArticle.id); document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' }); }}
                    className="flex items-center gap-2 transition-colors text-right ml-auto group"
                  >
                    <div className="min-w-0">
                      <div className="text-xs text-muted-foreground group-hover:text-gray-800">Next</div>
                      <div className="text-sm font-medium text-blue-600 group-hover:text-blue-800 sm:truncate break-words max-w-[40vw] sm:max-w-none">{nextArticle.title}</div>
                    </div>
                    <div className="h-8 w-8 rounded-full bg-blue-100 group-hover:bg-blue-200 flex items-center justify-center shrink-0 transition-colors">
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </button>
                ) : <div />}
              </div>
            );
          })()}
          <div className="pb-24" />
        </>
      )}
    </div>
  );
};

export default HelpArticleView;
