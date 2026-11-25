// @ts-nocheck
import React, { useState, useMemo } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import RichTextEditor from "@/components/Notifications/RichTextEditor";
import { supabase } from "@/integrations/supabase/client";
import { ImagePlus, X, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface ArticleOption {
  id: string;
  title: string;
  parent_id: string | null;
}

interface HelpArticleEditorProps {
  article: {
    id: string;
    title: string;
    description?: string | null;
    content: string;
    category: string;
    is_published: boolean;
    order_index: number;
    cover_image_url?: string | null;
    parent_id?: string | null;
    line_spacing?: string;
  } | null;
  categories: string[];
  allArticles?: ArticleOption[];
  onSave: (data: {
    title: string;
    description: string | null;
    content: string;
    category: string;
    is_published: boolean;
    order_index: number;
    cover_image_url: string | null;
    parent_id: string | null;
    line_spacing: string;
  }) => void;
  onCancel: () => void;
}

const HelpArticleEditor: React.FC<HelpArticleEditorProps> = ({ article, categories, allArticles = [], onSave, onCancel }) => {
  const [title, setTitle] = useState(article?.title || "");
  const [description, setDescription] = useState(article?.description || "");
  const [content, setContent] = useState(article?.content || "");
  const [category, setCategory] = useState(article?.category || "general");
  const [isPublished, setIsPublished] = useState(article?.is_published ?? false);
  const [orderIndex, setOrderIndex] = useState(article?.order_index ?? 0);
  const [coverImageUrl, setCoverImageUrl] = useState<string | null>(article?.cover_image_url || null);
  const [isParentArticle, setIsParentArticle] = useState(article ? article.parent_id === null : false);
  const [parentId, setParentId] = useState<string | null>(article?.parent_id ?? null);
  const [lineSpacing, setLineSpacing] = useState(article?.line_spacing || "normal");
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Get all descendant IDs of the current article to prevent cycles
  const getDescendantIds = (id: string): string[] => {
    const children = allArticles.filter((a) => a.parent_id === id);
    return children.flatMap((c) => [c.id, ...getDescendantIds(c.id)]);
  };

  const availableParents = useMemo(() => {
    // Only show top-level articles (those without a parent) as parent options
    const topLevel = allArticles.filter((a) => a.parent_id === null);
    if (!article?.id) return topLevel;
    const excludeIds = new Set([article.id, ...getDescendantIds(article.id)]);
    return topLevel.filter((a) => !excludeIds.has(a.id));
  }, [allArticles, article?.id]);

  const processFile = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be under 5MB");
      return;
    }

    setUploading(true);
    const fileExt = file.name.split(".").pop();
    const filePath = `help-covers/${Date.now()}-${Math.random().toString(36).slice(2)}.${fileExt}`;

    const { error } = await supabase.storage.from("announcements").upload(filePath, file);
    if (error) {
      toast.error("Failed to upload image");
      setUploading(false);
      return;
    }

    const { data: urlData } = supabase.storage.from("announcements").getPublicUrl(filePath);
    setCoverImageUrl(urlData.publicUrl);
    setUploading(false);
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleSubmit = () => {
    if (!title.trim()) return;
    onSave({
      title: title.trim(),
      description: description.trim() || null,
      content,
      category,
      is_published: isPublished,
      order_index: orderIndex,
      cover_image_url: coverImageUrl,
      parent_id: isParentArticle ? null : parentId,
      line_spacing: lineSpacing,
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{article ? "Edit Article" : "New Article"}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Label htmlFor="title">Title</Label>
          <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Article title" />
        </div>

        <div>
          <Label htmlFor="description">Description</Label>
          <Input id="description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short description shown below the thumbnail title" />
        </div>

        {/* Parent Article toggle */}
        <div className="flex items-center gap-2">
          <Switch
            checked={isParentArticle}
            onCheckedChange={(checked) => {
              setIsParentArticle(checked);
              if (checked) setParentId(null);
            }}
            id="isParent"
          />
          <Label htmlFor="isParent">This is a parent article</Label>
        </div>

        {/* Parent Article selector - only show if not a parent article */}
        {!isParentArticle && (
          <div>
            <Label>Parent Article</Label>
            <Select value={parentId || "__none__"} onValueChange={(v) => setParentId(v === "__none__" ? null : v)}>
              <SelectTrigger>
                <SelectValue placeholder="None (top-level)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">None (top-level)</SelectItem>
                {availableParents.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Cover Image Upload */}
        <div>
          <Label>Cover Image</Label>
          {coverImageUrl ? (
            <div className="relative mt-1 w-full max-w-md">
              <img src={coverImageUrl} alt="Cover" className="w-full aspect-[16/9] object-cover rounded-lg border border-border" />
              <Button
                type="button"
                variant="destructive"
                size="icon"
                className="absolute top-2 right-2 h-7 w-7"
                onClick={() => setCoverImageUrl(null)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <label
              className={`mt-1 flex items-center justify-center w-full max-w-md aspect-[16/9] rounded-lg border-2 border-dashed cursor-pointer transition-colors ${
                isDragging
                  ? "border-primary bg-primary/10"
                  : "border-border bg-muted/30 hover:bg-muted/50"
              }`}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
            >
              <input type="file" accept="image/*" className="hidden" onChange={handleCoverUpload} disabled={uploading} />
              {uploading ? (
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              ) : (
                <div className="flex flex-col items-center gap-1 text-muted-foreground">
                  <ImagePlus className="h-6 w-6" />
                  <span className="text-sm">{isDragging ? "Drop image here" : "Drag & drop or click to upload"}</span>
                </div>
              )}
            </label>
          )}
        </div>

        <div className="flex gap-4">
          <div className="flex-1">
            <Label>Category</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {categories.map((cat) => (
                  <SelectItem key={cat} value={cat} className="capitalize">
                    {cat.replace("-", " ")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="w-24">
            <Label htmlFor="order">Order</Label>
            <Input id="order" type="number" value={orderIndex} onChange={(e) => setOrderIndex(Number(e.target.value))} />
          </div>
        </div>

        {/* Line Spacing */}
        <div>
          <Label>Line Spacing</Label>
          <Select value={lineSpacing} onValueChange={setLineSpacing}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="compact">Compact</SelectItem>
              <SelectItem value="normal">Normal</SelectItem>
              <SelectItem value="relaxed">Relaxed</SelectItem>
              <SelectItem value="loose">Loose</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label>Content</Label>
          <RichTextEditor content={content} onChange={setContent} enableImageResize />
        </div>

        <div className="flex items-center gap-2">
          <Switch checked={isPublished} onCheckedChange={setIsPublished} id="published" />
          <Label htmlFor="published">Published</Label>
        </div>

        <div className="flex gap-2 justify-end pt-2">
          <Button variant="outline" onClick={onCancel}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={!title.trim()}>
            {article ? "Update" : "Create"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

export default HelpArticleEditor;
