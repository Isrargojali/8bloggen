// client/src/features/articles/components/ArticleEditor.jsx

import React, { useCallback, useState, forwardRef, useImperativeHandle } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Mark, Node } from "@tiptap/core";
import {
  FaBold,
  FaItalic,
  FaHeading,
  FaListUl,
  FaListOl,
  FaQuoteRight,
  FaLink,
  FaUnlink,
  FaUndo,
  FaRedo,
  FaImage
} from "react-icons/fa";

// Native lightweight Tiptap Link Mark
const LinkExtension = Mark.create({
  name: "link",
  priority: 1000,
  keepOnSplit: false,
  addAttributes() {
    return {
      href: { default: null },
      target: { default: "_blank" },
      rel: { default: "noopener noreferrer nofollow" }
    };
  },
  parseHTML() {
    return [{ tag: "a[href]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["a", HTMLAttributes, 0];
  },
  addCommands() {
    return {
      setLink:
        (attributes) =>
        ({ commands }) => {
          return commands.setMark(this.name, attributes);
        },
      unsetLink:
        () =>
        ({ commands }) => {
          return commands.unsetMark(this.name);
        }
    };
  }
});

// Semantic Image Extension for Media Assets
const ImageExtension = Node.create({
  name: "image",
  inline: false,
  group: "block",
  draggable: true,
  addAttributes() {
    return {
      src: { default: null },
      alt: { default: "" },
      title: { default: null },
      loading: { default: "lazy" },
      "data-media-id": { default: null },
      "data-caption": { default: null },
      "data-credit": { default: null },
      class: { default: "rounded-lg max-h-[500px] mx-auto object-contain my-4" }
    };
  },
  parseHTML() {
    return [
      {
        tag: "img[src]",
        getAttrs: (dom) => ({
          src: dom.getAttribute("src"),
          alt: dom.getAttribute("alt") || "",
          "data-media-id": dom.getAttribute("data-media-id"),
          "data-caption": dom.getAttribute("data-caption"),
          "data-credit": dom.getAttribute("data-credit")
        })
      }
    ];
  },
  renderHTML({ HTMLAttributes }) {
    return ["img", HTMLAttributes];
  }
});

const ArticleEditor = forwardRef(function ArticleEditor(
  {
    content = "",
    onChange,
    disabled = false,
    placeholder = "Write the article body here... Use H2 and H3 to structure regional history, geography, or cultural documentation.",
    onOpenMediaPicker = null
  },
  ref
) {
  const [linkInputVisible, setLinkInputVisible] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [2, 3] // Disallow arbitrary H1 in body; article title is H1
        }
      }),
      LinkExtension,
      ImageExtension
    ],
    content,
    editable: !disabled,
    onUpdate: ({ editor }) => {
      if (onChange) {
        onChange(editor.getHTML());
      }
    }
  });

  useImperativeHandle(
    ref,
    () => ({
      insertMediaAsset: (asset) => {
        if (!editor) return;
        const imgUrl = asset.variants?.large?.url || asset.publicUrl;
        const alt = asset.isDecorative ? "" : (asset.altText || "");
        editor
          .chain()
          .focus()
          .insertContent([
            {
              type: "image",
              attrs: {
                src: imgUrl,
                alt,
                "data-media-id": asset._id,
                "data-caption": asset.caption || null,
                "data-credit": asset.credit || null
              }
            },
            {
              type: "paragraph"
            }
          ])
          .run();
      },
      getSelection: () => {
        if (!editor) return null;
        const { from, to } = editor.state.selection;
        return { from, to, text: editor.state.doc.textBetween(from, to, "\n\n") };
      },
      replaceRange: ({ from, to, text }, content, { insertAfter = false } = {}) => {
        if (!editor || !editor.isEditable) return { ok: false, reason: "locked" };
        if (from < 0 || from > to || to > editor.state.doc.content.size) return { ok: false, reason: "changed" };
        if (editor.state.doc.textBetween(from, to, "\n\n") !== text) return { ok: false, reason: "changed" };
        editor.chain().focus().insertContentAt(insertAfter ? to : { from, to }, content).run();
        return { ok: true };
      }
    }),
    [editor]
  );

  const handleSetLink = useCallback(() => {
    if (!editor) return;

    if (!linkUrl.trim()) {
      editor.chain().focus().unsetLink().run();
      setLinkInputVisible(false);
      return;
    }

    let formattedUrl = linkUrl.trim();
    if (!/^https?:\/\//i.test(formattedUrl)) {
      formattedUrl = `https://${formattedUrl}`;
    }

    editor.chain().focus().setLink({ href: formattedUrl }).run();
    setLinkInputVisible(false);
    setLinkUrl("");
  }, [editor, linkUrl]);

  if (!editor) {
    return (
      <div className="h-64 flex items-center justify-center border border-slate-200 rounded-lg bg-slate-50 text-slate-400 text-sm">
        Loading editor...
      </div>
    );
  }

  const isLinkActive = editor.isActive("link");

  return (
    <div className="border border-slate-300 rounded-lg bg-white shadow-2xs overflow-hidden focus-within:border-blue-500 focus-within:ring-1 focus-within:ring-blue-500 transition-all">
      {/* Restrained Editorial Toolbar */}
      <div
        className="flex flex-wrap items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-2 border-b border-slate-200 bg-slate-50/80 text-slate-700"
        role="toolbar"
        aria-label="Editorial formatting options"
      >
        {/* Paragraph */}
        <button
          type="button"
          onClick={() => editor.chain().focus().setParagraph().run()}
          disabled={disabled}
          className={`min-w-[34px] min-h-[34px] px-2 py-1 text-xs font-semibold rounded flex items-center justify-center cursor-pointer ${
            editor.isActive("paragraph") && !editor.isActive("heading")
              ? "bg-blue-600 text-white"
              : "hover:bg-slate-200 text-slate-700"
          }`}
          aria-label="Normal text paragraph"
          title="Normal text"
        >
          P
        </button>

        {/* H2 */}
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          disabled={disabled}
          className={`min-w-[34px] min-h-[34px] px-2 py-1 text-xs font-bold rounded flex items-center justify-center gap-1 cursor-pointer ${
            editor.isActive("heading", { level: 2 })
              ? "bg-blue-600 text-white"
              : "hover:bg-slate-200 text-slate-700"
          }`}
          aria-label="Section Heading H2"
          title="Heading 2 (Section)"
        >
          <FaHeading className="text-[10px]" /> 2
        </button>

        {/* H3 */}
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          disabled={disabled}
          className={`min-w-[34px] min-h-[34px] px-2 py-1 text-xs font-bold rounded flex items-center justify-center gap-1 cursor-pointer ${
            editor.isActive("heading", { level: 3 })
              ? "bg-blue-600 text-white"
              : "hover:bg-slate-200 text-slate-700"
          }`}
          aria-label="Subsection Heading H3"
          title="Heading 3 (Subsection)"
        >
          <FaHeading className="text-[9px]" /> 3
        </button>

        <span className="w-px h-5 bg-slate-300 mx-0.5 sm:mx-1" aria-hidden="true" />

        {/* Bold */}
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          disabled={disabled}
          className={`min-w-[34px] min-h-[34px] p-1.5 text-xs rounded flex items-center justify-center cursor-pointer ${
            editor.isActive("bold")
              ? "bg-blue-600 text-white"
              : "hover:bg-slate-200 text-slate-700"
          }`}
          aria-label="Bold text"
          title="Bold (Ctrl+B)"
        >
          <FaBold />
        </button>

        {/* Italic */}
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          disabled={disabled}
          className={`min-w-[34px] min-h-[34px] p-1.5 text-xs rounded flex items-center justify-center cursor-pointer ${
            editor.isActive("italic")
              ? "bg-blue-600 text-white"
              : "hover:bg-slate-200 text-slate-700"
          }`}
          aria-label="Italic text"
          title="Italic (Ctrl+I)"
        >
          <FaItalic />
        </button>

        <span className="w-px h-5 bg-slate-300 mx-0.5 sm:mx-1" aria-hidden="true" />

        {/* Bullet List */}
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          disabled={disabled}
          className={`min-w-[34px] min-h-[34px] p-1.5 text-xs rounded flex items-center justify-center cursor-pointer ${
            editor.isActive("bulletList")
              ? "bg-blue-600 text-white"
              : "hover:bg-slate-200 text-slate-700"
          }`}
          aria-label="Bullet list"
          title="Bullet List"
        >
          <FaListUl />
        </button>

        {/* Numbered List */}
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          disabled={disabled}
          className={`min-w-[34px] min-h-[34px] p-1.5 text-xs rounded flex items-center justify-center cursor-pointer ${
            editor.isActive("orderedList")
              ? "bg-blue-600 text-white"
              : "hover:bg-slate-200 text-slate-700"
          }`}
          aria-label="Numbered list"
          title="Numbered List"
        >
          <FaListOl />
        </button>

        {/* Blockquote */}
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          disabled={disabled}
          className={`min-w-[34px] min-h-[34px] p-1.5 text-xs rounded flex items-center justify-center cursor-pointer ${
            editor.isActive("blockquote")
              ? "bg-blue-600 text-white"
              : "hover:bg-slate-200 text-slate-700"
          }`}
          aria-label="Block quote"
          title="Quote / Inscription extract"
        >
          <FaQuoteRight />
        </button>

        <span className="w-px h-5 bg-slate-300 mx-0.5 sm:mx-1" aria-hidden="true" />

        {/* Link toggle */}
        <button
          type="button"
          onClick={() => {
            if (isLinkActive) {
              editor.chain().focus().unsetLink().run();
            } else {
              setLinkInputVisible(!linkInputVisible);
            }
          }}
          disabled={disabled}
          className={`min-w-[34px] min-h-[34px] p-1.5 text-xs rounded flex items-center justify-center gap-1 cursor-pointer ${
            isLinkActive
              ? "bg-blue-600 text-white"
              : linkInputVisible
              ? "bg-blue-100 text-blue-800"
              : "hover:bg-slate-200 text-slate-700"
          }`}
          aria-label={isLinkActive ? "Remove link" : "Add web link"}
          title={isLinkActive ? "Remove link" : "Add link"}
        >
          {isLinkActive ? <FaUnlink /> : <FaLink />}
        </button>

        {/* Insert Image from Media Library */}
        {onOpenMediaPicker && (
          <button
            type="button"
            onClick={onOpenMediaPicker}
            disabled={disabled}
            className="min-w-[34px] min-h-[34px] p-1.5 text-xs rounded hover:bg-slate-200 text-slate-700 flex items-center justify-center gap-1 cursor-pointer"
            aria-label="Insert image from media library"
            title="Insert Image (Media Library)"
          >
            <FaImage />
            <span className="text-[11px] font-medium hidden sm:inline">Image</span>
          </button>
        )}

        <span className="w-px h-5 bg-slate-300 mx-0.5 sm:mx-1" aria-hidden="true" />

        {/* Undo */}
        <button
          type="button"
          onClick={() => editor.chain().focus().undo().run()}
          disabled={disabled || !editor.can().undo()}
          className="min-w-[34px] min-h-[34px] p-1.5 text-xs rounded hover:bg-slate-200 text-slate-700 disabled:opacity-40 disabled:hover:bg-transparent flex items-center justify-center cursor-pointer"
          aria-label="Undo last change"
          title="Undo"
        >
          <FaUndo />
        </button>

        {/* Redo */}
        <button
          type="button"
          onClick={() => editor.chain().focus().redo().run()}
          disabled={disabled || !editor.can().redo()}
          className="min-w-[34px] min-h-[34px] p-1.5 text-xs rounded hover:bg-slate-200 text-slate-700 disabled:opacity-40 disabled:hover:bg-transparent flex items-center justify-center cursor-pointer"
          aria-label="Redo last change"
          title="Redo"
        >
          <FaRedo />
        </button>
      </div>

      {/* Popover / Bar for inserting link */}
      {linkInputVisible && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2.5 bg-blue-50 border-b border-blue-200">
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://example.com/reference-page"
            className="flex-1 px-3 py-1.5 text-xs border border-blue-300 rounded bg-white text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500 min-h-[36px]"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleSetLink();
              } else if (e.key === "Escape") {
                setLinkInputVisible(false);
              }
            }}
          />
          <div className="flex items-center gap-2 justify-end">
            <button
              type="button"
              onClick={handleSetLink}
              className="px-3 py-1.5 text-xs font-semibold bg-blue-600 text-white rounded hover:bg-blue-700 min-h-[36px] cursor-pointer"
            >
              Apply Link
            </button>
            <button
              type="button"
              onClick={() => setLinkInputVisible(false)}
              className="px-2 py-1.5 text-xs text-slate-600 hover:text-slate-800 min-h-[36px] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Comfortable Reading/Writing Column (700-820px max) */}
      <div className="p-4 sm:p-6 bg-white min-h-[320px] max-w-[820px] mx-auto">
        <EditorContent
          editor={editor}
          className="tiptap-content font-ui focus:outline-none"
        />
      </div>
    </div>
  );
});

export default ArticleEditor;
