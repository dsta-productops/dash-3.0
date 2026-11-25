// @ts-nocheck
import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Search, Plus, ChevronLeft, Mail, ListTree, RotateCcw, X } from "lucide-react";
import HelpArticleCard from "@/components/HelpCentre/HelpArticleCard";
import HelpArticleView from "@/components/HelpCentre/HelpArticleView";
import HelpArticleEditor from "@/components/HelpCentre/HelpArticleEditor";
import HelpArticleTree from "@/components/HelpCentre/HelpArticleTree";
import { toast } from "sonner";
import DeleteConfirmationModal from "@/components/ManageDatabase/DeleteConfirmationModal";
import helpIllustration from "@/assets/help-centre-illustration.png";
import helpLoadingIllustration from "@/assets/help-centre-loading.png";
import { trackActionGlobal } from "@/hooks/useActivityTracker";
import { useTourStatus } from "@/components/GuidedTour/useTourStatus";

interface HelpArticle {
  id: string;
  title: string;
  content: string;
  category: string;
  order_index: number;
  is_published: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  cover_image_url: string | null;
  parent_id: string | null;
  line_spacing: string;
}

const CATEGORIES = ["general", "getting-started", "surveys", "projects", "metrics"];

const CATEGORY_LABELS: Record<string, string> = {
  general: "General",
  "getting-started": "Getting Started",
  surveys: "Surveys",
  projects: "Projects",
  metrics: "UX Metrics",
  admin: "Admin",
};

const HelpCentre: React.FC = () => {
  const { isSuperAdmin, canToggleRole, setActiveRole } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [articles, setArticles] = useState<HelpArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [showTree, setShowTree] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const { resetTour } = useTourStatus();

  const activeArticleId = searchParams.get("article");
  const activeMode = searchParams.get("mode");

  const selectedArticle = useMemo(
    () => articles.find((article) => article.id === activeArticleId) ?? null,
    [articles, activeArticleId]
  );

  const editingArticle = activeMode === "edit" ? selectedArticle : null;
  const editorOpen = activeMode === "edit" || activeMode === "new";

  const clearViewState = () => setSearchParams({}, { replace: true });
  const openArticle = (articleId: string) => { trackActionGlobal("help_article_viewed", { articleId }); setSearchParams({ article: articleId }, { replace: true }); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const openEditor = (article?: HelpArticle | null) => {
    if (article?.id) {
      setSearchParams({ article: article.id, mode: "edit" }, { replace: true });
      return;
    }
    setSearchParams({ mode: "new" }, { replace: true });
  };

  const fetchArticles = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("help_articles")
      .select("*")
      .order("order_index", { ascending: true })
      .order("created_at", { ascending: false });

    if (error) {
      toast.error("Failed to load help articles");
    } else {
      setArticles(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchArticles();
    trackActionGlobal("help_centre_viewed");
  }, []);

  // Helper: get children of a given parent
  const getChildren = (parentId: string | null) =>
    articles
      .filter((a) => a.parent_id === parentId)
      .sort((a, b) => a.order_index - b.order_index);

  const getChildCount = (id: string) => articles.filter((a) => a.parent_id === id).length;

  // Build breadcrumb path from root to the given article
  const getBreadcrumbs = (articleId: string): { id: string | null; title: string }[] => {
    const crumbs: { id: string | null; title: string }[] = [];
    let current = articles.find((a) => a.id === articleId);
    while (current?.parent_id) {
      const parent = articles.find((a) => a.id === current.parent_id);
      if (!parent) break;
      crumbs.unshift({ id: parent.id, title: parent.title });
      current = parent;
    }
    crumbs.unshift({ id: null, title: "Help Centre" });
    return crumbs;
  };

  // Navigate handler for breadcrumbs and child clicks
  const handleNavigate = (articleId: string | null) => {
    if (!articleId) {
      clearViewState();
    } else {
      openArticle(articleId);
    }
    document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Top-level articles (no parent)
  const topLevelArticles = useMemo(
    () => getChildren(null),
    [articles]
  );

  const [visibleParentCount, setVisibleParentCount] = useState(3);

  // Reset visible count when articles change
  useEffect(() => {
    setVisibleParentCount(3);
  }, [articles.length]);

  const filteredArticles = useMemo(() => {
    const parseNumericPrefix = (title: string): number[] => {
      const match = title.match(/^(\d+(?:\.\d+)*)/);
      if (!match) return [];
      return match[1].split('.').map(Number);
    };

    const compareNumericPrefixes = (a: HelpArticle, b: HelpArticle): number => {
      const segsA = parseNumericPrefix(a.title);
      const segsB = parseNumericPrefix(b.title);
      if (segsA.length === 0 && segsB.length === 0) return a.order_index - b.order_index;
      if (segsA.length === 0) return 1;
      if (segsB.length === 0) return -1;
      for (let i = 0; i < Math.max(segsA.length, segsB.length); i++) {
        const valA = segsA[i] ?? 0;
        const valB = segsB[i] ?? 0;
        if (valA !== valB) return valA - valB;
      }
      return 0;
    };

    return articles
      .filter((article) => {
        const q = search.toLowerCase();
        const plainContent = article.content.replace(/<[^>]*>/g, "").replace(/&nbsp;/gi, " ").toLowerCase();
        const desc = (article.description || "").toLowerCase();
        const matchesSearch = !search || article.title.toLowerCase().includes(q) || plainContent.includes(q) || desc.includes(q);
        const matchesCategory = !selectedCategory || article.category === selectedCategory;
        const isChildFilter = (search || selectedCategory) ? !!article.parent_id : true;
        return matchesSearch && matchesCategory && isChildFilter;
      })
      .sort(compareNumericPrefixes);
  }, [articles, search, selectedCategory]);


  const handleDeleteConfirm = async () => {
    if (!deleteConfirmId) return;
    setIsDeleting(true);
    const { error } = await supabase.from("help_articles").delete().eq("id", deleteConfirmId);
    setIsDeleting(false);
    setDeleteConfirmId(null);
    if (error) {
      toast.error("Failed to delete article");
      return;
    }
    toast.success("Article deleted");
    clearViewState();
    fetchArticles();
  };

  const handleSave = async (data: {
    title: string;
    content: string;
    category: string;
    is_published: boolean;
    order_index: number;
    cover_image_url: string | null;
    parent_id: string | null;
    line_spacing: string;
  }) => {
    if (editingArticle) {
      const { error } = await supabase
        .from("help_articles")
        .update({ ...data, updated_at: new Date().toISOString() })
        .eq("id", editingArticle.id);
      if (error) {
        toast.error("Failed to update article");
        return;
      }
      toast.success("Article updated");
      setSearchParams({ article: editingArticle.id }, { replace: true });
    } else {
      const { error } = await supabase.from("help_articles").insert([data]);
      if (error) {
        toast.error("Failed to create article");
        return;
      }
      toast.success("Article created");
      clearViewState();
    }
    fetchArticles();
  };

  // Editor view
  if (editorOpen) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pb-12 mt-6">
        <HelpArticleEditor
          article={editingArticle}
          categories={CATEGORIES}
          allArticles={articles.map((a) => ({ id: a.id, title: a.title, parent_id: a.parent_id }))}
          onSave={handleSave}
          onCancel={() => (editingArticle ? openArticle(editingArticle.id) : clearViewState())}
        />
      </div>
    );
  }

  // Article detail view
  if (activeArticleId && loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20 flex flex-col items-center text-center animate-pulse">
        <img src={helpLoadingIllustration} alt="" className="max-w-[200px]" />
        <p className="text-muted-foreground text-sm mt-4">Preparing helpful tips and guides for you…</p>
      </div>
    );
  }

  if (selectedArticle) {
    const childArticles = getChildren(selectedArticle.id);
    const breadcrumbs = getBreadcrumbs(selectedArticle.id);
    const parentArticle = selectedArticle.parent_id
      ? articles.find((a) => a.id === selectedArticle.parent_id)
      : null;

    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pb-12 mt-6 overflow-x-hidden min-w-0">
        <HelpArticleView
          article={selectedArticle}
          isSuperAdmin={isSuperAdmin}
          onEdit={() => openEditor(selectedArticle)}
          onDelete={() => setDeleteConfirmId(selectedArticle.id)}
          breadcrumbs={breadcrumbs}
          onNavigate={handleNavigate}
          childArticles={childArticles}
          allArticles={articles}
          onRefresh={fetchArticles}
          siblingArticles={
            selectedArticle.parent_id
              ? articles
                  .filter((a) => a.parent_id === selectedArticle.parent_id && a.is_published)
                  .sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))
              : []
          }
        />
      </div>
    );
  }

  // Determine which articles to show
  const isFiltering = search || selectedCategory;

  // Build breadcrumb string for search results (exclude "Help Centre" prefix)
  const getBreadcrumbString = (articleId: string): string => {
    const crumbs = getBreadcrumbs(articleId);
    return crumbs.filter((c) => c.id !== null).map((c) => c.title).join(" > ");
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pb-12">
      {/* Hero Banner */}
      <div className="relative bg-blue-50 rounded-2xl px-8 py-10 mb-10 mt-6 overflow-hidden">
        <div className="relative z-10 max-w-xl">
          <h1 className="text-3xl font-bold text-foreground mb-5">
            Hi, how can we help you today?
          </h1>

          <div className="relative mb-5">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search for keywords"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                const q = e.target.value.trim();
                if (q.length >= 3) {
                  clearTimeout(window.__helpSearchTimeout);
                  window.__helpSearchTimeout = setTimeout(() => trackActionGlobal("help_centre_search", { query: q }), 1000);
                }
              }}
              className="pl-9 pr-8 bg-white border-border"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex gap-2 flex-wrap">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat === selectedCategory ? null : cat)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs transition-colors whitespace-nowrap cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-primary text-primary-foreground border border-primary'
                    : 'bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-200 hover:border-neutral-300'
                }`}
              >
                {CATEGORY_LABELS[cat] || cat}
              </button>
            ))}
          </div>
        </div>

        <img
          src={helpIllustration}
          alt="Help centre illustration"
          className="hidden md:block absolute -right-2 -bottom-2 h-[110%] max-h-[280px] object-contain pointer-events-none select-none"
        />
      </div>

      {/* Super admin buttons */}
      {isSuperAdmin && (
        <div className="flex justify-end gap-2 mb-6">
          <Button
            size="sm"
            variant={showTree ? "default" : "outline"}
            onClick={() => setShowTree(!showTree)}
            className="gap-1"
          >
            <ListTree className="h-4 w-4" /> {showTree ? "Hide Structure" : "Manage Structure"}
          </Button>
          <Button
            size="sm"
            onClick={() => openEditor(null)}
            className="gap-1"
          >
            <Plus className="h-4 w-4" /> New Article
          </Button>
        </div>
      )}

      {/* Tree view (superadmin only) */}
      {isSuperAdmin && showTree && (
        <div className="mb-8">
          <HelpArticleTree
            articles={articles}
            onRefresh={fetchArticles}
            onEditArticle={(id) => {
              const art = articles.find((a) => a.id === id);
              if (art) openEditor(art);
            }}
          />
        </div>
      )}

      {loading ? (
        <div className="py-20 flex flex-col items-center text-center animate-pulse">
          <img src={helpLoadingIllustration} alt="" className="max-w-[200px]" />
          <p className="text-muted-foreground text-sm mt-4">Preparing helpful tips and guides for you…</p>
        </div>
      ) : isFiltering ? (
        <>
          <h2 className="text-xl font-bold text-foreground mb-5">
            {filteredArticles.length === 0
              ? "No articles match your search."
              : `Search Results (${filteredArticles.length})`}
          </h2>
          {filteredArticles.length > 0 && (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 mb-10">
              {filteredArticles.map((article) => (
                <HelpArticleCard
                  key={article.id}
                  article={article}
                  isSuperAdmin={isSuperAdmin}
                  childCount={getChildCount(article.id)}
                  breadcrumb={article.parent_id ? getBreadcrumbString(article.id) : undefined}
                  onClick={() => openArticle(article.id)}
                />
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          {/* Popular Topics — only top-level */}
          <section className="mb-10">
            <h2 className="text-xl font-bold text-foreground mb-5">Explore Topics</h2>
             {topLevelArticles.length === 0 ? (
              <p className="text-muted-foreground">No help articles yet.</p>
            ) : (
              <>
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {topLevelArticles.slice(0, visibleParentCount).map((article) => (
                    <HelpArticleCard
                      key={article.id}
                      article={article}
                      isSuperAdmin={isSuperAdmin}
                      childCount={getChildCount(article.id)}
                      onClick={() => openArticle(article.id)}
                    />
                  ))}
                </div>
                {visibleParentCount < topLevelArticles.length && (
                  <div className="flex justify-center mt-6">
                    <button
                      onClick={() => setVisibleParentCount((prev) => prev + 3)}
                      className="text-sm font-medium text-blue-600 hover:text-blue-800 transition-colors"
                    >
                      View More
                    </button>
                  </div>
                )}
              </>
            )}
          </section>


          {/* Restart Tutorial + Still have questions? */}
          <section className="border-t pt-8">
            <div className="flex items-start gap-6 flex-wrap">
              <button
                onClick={() => navigate('/submit-feedback')}
                className="flex items-start gap-4 flex-1 min-w-[200px] text-left rounded-lg p-3 -m-3 hover:bg-muted/50 transition-colors cursor-pointer"
              >
                <div className="h-12 w-12 rounded-lg bg-muted flex items-center justify-center shrink-0">
                  <Mail className="h-5 w-5 text-muted-foreground" />
                </div>
                <div>
                  <span className="font-semibold text-foreground">Contact Us</span>
                  <p className="text-sm text-muted-foreground">
                    Send us a feedback form and we will get back to you asap!
                  </p>
                </div>
              </button>
              <button
                onClick={async () => {
                  await resetTour();
                  if (canToggleRole) {
                    setActiveRole('user_di');
                  }
                  navigate('/');
                }}
                className="flex items-start gap-4 flex-1 min-w-[200px] text-left rounded-lg p-3 -m-3 hover:bg-muted/50 transition-colors cursor-pointer"
              >
                <div className="h-12 w-12 rounded-lg bg-muted flex items-center justify-center shrink-0">
                  <RotateCcw className="h-5 w-5 text-muted-foreground" />
                </div>
                <div>
                  <span className="font-semibold text-foreground">Restart Tutorial</span>
                  <p className="text-sm text-muted-foreground">
                    Walk through DASH's key features again with the guided tutorial.
                  </p>
                </div>
              </button>
            </div>
          </section>
        </>
      )}

      <DeleteConfirmationModal
        isOpen={!!deleteConfirmId}
        onClose={() => setDeleteConfirmId(null)}
        onConfirm={handleDeleteConfirm}
        isLoading={isDeleting}
        itemType="article"
      />
    </div>
  );
};

export default HelpCentre;
