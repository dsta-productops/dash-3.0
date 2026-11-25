// @ts-nocheck
import React, { useCallback, useRef, useEffect, useState } from "react";
import { useEditor, EditorContent, BubbleMenu } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import ImageExtension from "@tiptap/extension-image";
import Underline from "@tiptap/extension-underline";
import Table from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import TextAlign from "@tiptap/extension-text-align";
import Placeholder from "@tiptap/extension-placeholder";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { v4 as uuidv4 } from "uuid";
import {
  Bold, Italic, Strikethrough, Underline as UnderlineIcon,
  Link as LinkIcon, Heading2, List, ListOrdered,
  AlignLeft, AlignCenter, AlignRight, Paperclip, Undo, Redo, Table as TableIcon,
  Plus, Minus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Slider } from "@/components/ui/slider";

interface RichTextEditorProps {
  content: string;
  onChange: (html: string) => void;
  enableImageResize?: boolean;
}

const ToolbarButton = ({ onClick, active, children, title }: any) => (
  <button
    type="button"
    onClick={onClick}
    title={title}
    className={cn(
      "p-1.5 rounded hover:bg-muted transition-colors",
      active && "bg-muted text-primary"
    )}
  >
    {children}
  </button>
);

// Custom image extension that supports width attribute
const ResizableImage = ImageExtension.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (element) => element.getAttribute("width") || element.style.width || null,
        renderHTML: (attributes) => {
          if (!attributes.width) return {};
          return { width: attributes.width, style: `width: ${attributes.width}` };
        },
      },
    };
  },
});

// Custom TableCell with width/height attributes
const CustomTableCell = TableCell.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      colwidth: {
        default: null,
        parseHTML: (element) => {
          const colwidth = element.getAttribute("colwidth");
          return colwidth ? colwidth.split(",").map(Number) : null;
        },
        renderHTML: (attributes) => {
          if (!attributes.colwidth) return {};
          return { colwidth: attributes.colwidth.join(","), style: `width: ${attributes.colwidth[0]}px` };
        },
      },
      height: {
        default: null,
        parseHTML: (element) => element.style.height || element.getAttribute("height") || null,
        renderHTML: (attributes) => {
          if (!attributes.height) return {};
          return { style: `height: ${attributes.height}${attributes.colwidth ? `; width: ${attributes.colwidth[0]}px` : ''}` };
        },
      },
    };
  },
});

// Custom TableHeader with same attributes
const CustomTableHeader = TableHeader.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      colwidth: {
        default: null,
        parseHTML: (element) => {
          const colwidth = element.getAttribute("colwidth");
          return colwidth ? colwidth.split(",").map(Number) : null;
        },
        renderHTML: (attributes) => {
          if (!attributes.colwidth) return {};
          return { colwidth: attributes.colwidth.join(","), style: `width: ${attributes.colwidth[0]}px` };
        },
      },
      height: {
        default: null,
        parseHTML: (element) => element.style.height || element.getAttribute("height") || null,
        renderHTML: (attributes) => {
          if (!attributes.height) return {};
          return { style: `height: ${attributes.height}${attributes.colwidth ? `; width: ${attributes.colwidth[0]}px` : ''}` };
        },
      },
    };
  },
});

const RichTextEditor: React.FC<RichTextEditorProps> = ({ content, onChange, enableImageResize = false }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [imageWidth, setImageWidth] = useState<number>(100);
  const [cellWidth, setCellWidth] = useState<number>(100);
  const [cellHeight, setCellHeight] = useState<number>(40);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Link.configure({ openOnClick: false }),
      ResizableImage.configure({ inline: true, allowBase64: true }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Placeholder.configure({ placeholder: "Your description..." }),
      Table.configure({ resizable: true }),
      TableRow,
      CustomTableHeader,
      CustomTableCell,
    ],
    content,
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
  });

  // Sync external content changes into the editor
  useEffect(() => {
    if (editor && content !== undefined) {
      const currentHTML = editor.getHTML();
      if (currentHTML !== content) {
        editor.commands.setContent(content || "", false);
      }
    }
  }, [editor, content]);

  // Track selected image width
  useEffect(() => {
    if (!editor || !enableImageResize) return;
    const handleSelectionUpdate = () => {
      const { node } = editor.state.selection as any;
      if (node?.type.name === "image") {
        const w = node.attrs.width;
        if (w) {
          const num = parseInt(String(w).replace("%", ""), 10);
          if (!isNaN(num)) setImageWidth(num);
          else setImageWidth(100);
        } else {
          setImageWidth(100);
        }
      }
    };
    editor.on("selectionUpdate", handleSelectionUpdate);
    return () => { editor.off("selectionUpdate", handleSelectionUpdate); };
  }, [editor, enableImageResize]);

  const handleImageUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editor) return;
    const fileExt = file.name.split(".").pop();
    const filePath = `${uuidv4()}.${fileExt}`;
    const { error } = await supabase.storage.from("announcements").upload(filePath, file);
    if (error) { toast.error("Failed to upload image"); return; }
    const { data } = supabase.storage.from("announcements").getPublicUrl(filePath);
    editor.chain().focus().setImage({ src: data.publicUrl }).run();
    toast.success("Image inserted");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, [editor]);

  const setLink = useCallback(() => {
    if (!editor) return;
    const url = window.prompt("Enter URL:");
    if (!url) { editor.chain().focus().unsetLink().run(); return; }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  }, [editor]);

  const applyImageWidth = useCallback((widthPercent: number) => {
    if (!editor) return;
    editor.chain().focus().updateAttributes("image", { width: `${widthPercent}%` }).run();
    setImageWidth(widthPercent);
  }, [editor]);

  const applyCellWidth = useCallback((w: number) => {
    if (!editor) return;
    setCellWidth(w);
    editor.chain().focus().setCellAttribute("colwidth", [w]).run();
  }, [editor]);

  const applyCellHeight = useCallback((h: number) => {
    if (!editor) return;
    setCellHeight(h);
    editor.chain().focus().setCellAttribute("height", `${h}px`).run();
  }, [editor]);

  if (!editor) return null;

  const iconSize = "h-4 w-4";

  return (
    <div className="border rounded-md overflow-hidden">
      {/* Image resize bubble menu */}
      {enableImageResize && (
        <BubbleMenu
          editor={editor}
          tippyOptions={{ duration: 150, placement: "top", interactive: true }}
          shouldShow={({ editor }) => {
            const { node } = editor.state.selection as any;
            return node?.type.name === "image";
          }}
        >
          <div className="bg-popover border rounded-lg shadow-lg p-3 flex items-center gap-2 min-w-[160px]">
            <span className="text-xs font-medium text-muted-foreground whitespace-nowrap">Width</span>
            <input
              type="number"
              min={10}
              max={100}
              value={imageWidth}
              onChange={(e) => {
                const val = Math.min(100, Math.max(10, parseInt(e.target.value) || 10));
                applyImageWidth(val);
              }}
              className="w-16 h-7 text-xs text-center rounded border border-border bg-background focus:outline-none focus:ring-1 focus:ring-ring"
            />
            <span className="text-xs font-medium text-muted-foreground">%</span>
          </div>
        </BubbleMenu>
      )}

      <div className="flex items-center gap-0.5 px-2 py-1.5 border-b bg-muted/30 flex-wrap">
        <ToolbarButton onClick={() => editor.chain().focus().toggleBold().run()} active={editor.isActive("bold")} title="Bold">
          <Bold className={iconSize} />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().toggleItalic().run()} active={editor.isActive("italic")} title="Italic">
          <Italic className={iconSize} />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().toggleStrike().run()} active={editor.isActive("strike")} title="Strikethrough">
          <Strikethrough className={iconSize} />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().toggleUnderline().run()} active={editor.isActive("underline")} title="Underline">
          <UnderlineIcon className={iconSize} />
        </ToolbarButton>
        <ToolbarButton onClick={setLink} active={editor.isActive("link")} title="Link">
          <LinkIcon className={iconSize} />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} active={editor.isActive("heading", { level: 2 })} title="Heading">
          <Heading2 className={iconSize} />
        </ToolbarButton>

        <div className="w-px h-5 bg-border mx-1" />

        <ToolbarButton onClick={() => editor.chain().focus().toggleBulletList().run()} active={editor.isActive("bulletList")} title="Bullet List">
          <List className={iconSize} />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().toggleOrderedList().run()} active={editor.isActive("orderedList")} title="Numbered List">
          <ListOrdered className={iconSize} />
        </ToolbarButton>

        <div className="w-px h-5 bg-border mx-1" />

        <ToolbarButton onClick={() => editor.chain().focus().setTextAlign("left").run()} active={editor.isActive({ textAlign: "left" })} title="Align Left">
          <AlignLeft className={iconSize} />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().setTextAlign("center").run()} active={editor.isActive({ textAlign: "center" })} title="Align Center">
          <AlignCenter className={iconSize} />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().setTextAlign("right").run()} active={editor.isActive({ textAlign: "right" })} title="Align Right">
          <AlignRight className={iconSize} />
        </ToolbarButton>

        <div className="w-px h-5 bg-border mx-1" />

        <ToolbarButton onClick={() => fileInputRef.current?.click()} title="Insert Image">
          <Paperclip className={iconSize} />
        </ToolbarButton>
        <ToolbarButton onClick={() => {
          const rows = parseInt(window.prompt("Number of rows:", "3") || "", 10);
          if (!rows || rows < 1) return;
          const cols = parseInt(window.prompt("Number of columns:", "3") || "", 10);
          if (!cols || cols < 1) return;
          editor.chain().focus().insertTable({ rows, cols, withHeaderRow: true }).run();
        }} title="Insert Table">
          <TableIcon className={iconSize} />
        </ToolbarButton>

        {editor.isActive("table") && (
          <>
            <ToolbarButton onClick={() => editor.chain().focus().addRowAfter().run()} title="Add Row">
              <Plus className={iconSize} />
            </ToolbarButton>
            <ToolbarButton onClick={() => editor.chain().focus().deleteRow().run()} title="Delete Row">
              <Minus className={iconSize} />
            </ToolbarButton>
            <span className="w-px h-5 bg-border mx-0.5" />
            <ToolbarButton onClick={() => editor.chain().focus().addColumnAfter().run()} title="Add Column">
              <Plus className={iconSize} />
            </ToolbarButton>
            <ToolbarButton onClick={() => editor.chain().focus().deleteColumn().run()} title="Delete Column">
              <Minus className={iconSize} />
            </ToolbarButton>
          </>
        )}

        <div className="flex-1" />

        <ToolbarButton onClick={() => editor.chain().focus().undo().run()} title="Undo">
          <Undo className={iconSize} />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().redo().run()} title="Redo">
          <Redo className={iconSize} />
        </ToolbarButton>
      </div>

      <div className="h-[300px] overflow-y-auto">
        <EditorContent
          editor={editor}
          className="min-h-[280px] px-4 py-3 prose prose-sm max-w-none text-left focus-within:outline-none
            [&_.tiptap]:outline-none [&_.tiptap]:min-h-[280px] [&_.tiptap]:text-left
            [&_.tiptap_img]:max-w-full [&_.tiptap_img]:h-auto [&_.tiptap_img]:rounded [&_.tiptap_img]:inline
            [&_.tiptap_.is-editor-empty:first-child::before]:text-muted-foreground
            [&_.tiptap_.is-editor-empty:first-child::before]:content-[attr(data-placeholder)]
            [&_.tiptap_.is-editor-empty:first-child::before]:float-left
            [&_.tiptap_.is-editor-empty:first-child::before]:pointer-events-none
            [&_.tiptap_.is-editor-empty:first-child::before]:h-0
            [&_.tiptap_table]:w-full [&_.tiptap_table]:border-collapse [&_.tiptap_table]:border [&_.tiptap_table]:border-border
            [&_.tiptap_td]:border [&_.tiptap_td]:border-border [&_.tiptap_td]:px-3 [&_.tiptap_td]:py-2 [&_.tiptap_td]:text-sm
            [&_.tiptap_th]:border [&_.tiptap_th]:border-border [&_.tiptap_th]:bg-muted [&_.tiptap_th]:px-3 [&_.tiptap_th]:py-2 [&_.tiptap_th]:font-semibold [&_.tiptap_th]:text-sm [&_.tiptap_th]:text-left
            [&_.tiptap_tr:nth-child(even)]:bg-muted/30
            [&_.tiptap_ul]:my-1 [&_.tiptap_ol]:my-1 [&_.tiptap_li]:my-0 [&_.tiptap_li]:py-0
            [&_.tiptap_p]:my-1 [&_.tiptap_p:empty]:min-h-[1em] [&_.tiptap_p:empty]:before:content-['\00a0'] [&_.tiptap_h1]:mb-2 [&_.tiptap_h2]:mb-2 [&_.tiptap_h3]:mb-2
            [&_.tiptap_a]:text-primary [&_.tiptap_a]:underline
            [&_.tiptap_.column-resize-handle]:absolute [&_.tiptap_.column-resize-handle]:right-[-2px]
            [&_.tiptap_.column-resize-handle]:top-0 [&_.tiptap_.column-resize-handle]:bottom-0
            [&_.tiptap_.column-resize-handle]:w-1 [&_.tiptap_.column-resize-handle]:bg-primary/50
            [&_.tiptap_.column-resize-handle]:cursor-col-resize
            [&_.tiptap_.tableWrapper]:overflow-x-auto [&_.tiptap_.selectedCell]:bg-primary/10
            [&_.tiptap_.resize-cursor]:cursor-col-resize"
        />
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleImageUpload}
      />
    </div>
  );
};

export default RichTextEditor;
