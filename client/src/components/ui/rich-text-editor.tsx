import { useEffect, useRef, useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Palette,
  RemoveFormatting,
  Underline,
  Unlink,
} from "lucide-react";
import { sanitizeRichText, containsHtmlMarkup } from "@/lib/sanitize-rich-text";

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  isRTL?: boolean;
  className?: string;
  adminT?: (key: string) => string;
}

const DEFAULT_LABELS: Record<string, string> = {
  "storeSettings.richTextToolbar": "Форматирование текста",
  "storeSettings.richTextHeading": "Подзаголовок",
  "storeSettings.richTextBold": "Жирный",
  "storeSettings.richTextItalic": "Курсив",
  "storeSettings.richTextUnderline": "Подчёркнутый",
  "storeSettings.richTextBulletList": "Маркированный список",
  "storeSettings.richTextNumberedList": "Нумерованный список",
  "storeSettings.richTextAlignLeft": "По левому краю",
  "storeSettings.richTextAlignCenter": "По центру",
  "storeSettings.richTextAlignRight": "По правому краю",
  "storeSettings.richTextColor": "Цвет текста",
  "storeSettings.richTextLink": "Вставить ссылку",
  "storeSettings.richTextUnlink": "Удалить ссылку",
  "storeSettings.richTextClear": "Очистить форматирование",
  "actions.save": "Сохранить",
  "actions.cancel": "Отмена",
};

const TEXT_COLORS = [
  { label: "default", value: "#1f2937" },
  { label: "muted", value: "#6b7280" },
  { label: "orange", value: "#ea580c" },
  { label: "red", value: "#dc2626" },
  { label: "green", value: "#16a34a" },
  { label: "blue", value: "#2563eb" },
];

function plainTextToHtml(text: string): string {
  if (!text) return "";
  if (containsHtmlMarkup(text)) return sanitizeRichText(text);
  return text
    .split(/\n{2,}/)
    .map((para) => `<p>${para.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>")}</p>`)
    .join("");
}

export function RichTextEditor({
  value,
  onChange,
  placeholder,
  isRTL = false,
  className = "",
  adminT,
}: RichTextEditorProps) {
  const tLabel = (key: string) => (adminT ? adminT(key) : DEFAULT_LABELS[key] || key);
  const editorRef = useRef<HTMLDivElement>(null);
  const lastEmittedRef = useRef<string | null>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [isEmpty, setIsEmpty] = useState(!value || value.replace(/<[^>]*>/g, "").trim() === "");

  // Sync external value changes (initial mount, language switch, or form reset) without breaking cursor position
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const normalizedValue = value || "";
    if (lastEmittedRef.current !== null && normalizedValue === lastEmittedRef.current) return;
    const html = plainTextToHtml(normalizedValue);
    el.innerHTML = html;
    lastEmittedRef.current = normalizedValue;
    setIsEmpty(el.textContent?.trim() === "");
  }, [value]);

  const emitChange = () => {
    const el = editorRef.current;
    if (!el) return;
    const raw = el.innerHTML;
    const text = el.textContent?.trim() || "";
    setIsEmpty(text === "");
    const next = text === "" ? "" : sanitizeRichText(raw);
    lastEmittedRef.current = next;
    onChange(next);
  };

  const exec = (command: string, commandValue?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, commandValue);
    emitChange();
  };

  const toggleHeading = () => {
    editorRef.current?.focus();
    const block = (document.queryCommandValue("formatBlock") || "").toLowerCase();
    document.execCommand("formatBlock", false, block === "h3" ? "p" : "h3");
    emitChange();
  };

  const openLinkPopover = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    }
    setShowColorPicker(false);
    setShowLinkInput((prev) => !prev);
  };

  const applyLink = () => {
    const trimmed = linkUrl.trim();
    if (!trimmed) {
      setShowLinkInput(false);
      return;
    }
    const normalized =
      /^(https?:\/\/|mailto:|tel:|\/|#)/i.test(trimmed) ? trimmed : `https://${trimmed}`;

    editorRef.current?.focus();
    if (savedRangeRef.current) {
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(savedRangeRef.current);
    }
    document.execCommand("createLink", false, normalized);
    setLinkUrl("");
    setShowLinkInput(false);
    savedRangeRef.current = null;
    emitChange();
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const html = e.clipboardData.getData("text/html");
    const text = e.clipboardData.getData("text/plain");
    if (html) {
      const clean = sanitizeRichText(html);
      document.execCommand("insertHTML", false, clean);
    } else if (text) {
      document.execCommand("insertText", false, text);
    }
    emitChange();
  };

  const toolBtnClass =
    "h-8 w-8 rounded-md flex items-center justify-center text-gray-700 hover:bg-gray-200/80 hover:text-gray-900 transition-colors shrink-0";

  return (
    <div className={`rounded-xl border border-gray-200 bg-white overflow-hidden focus-within:ring-2 focus-within:ring-primary/30 focus-within:border-primary transition-shadow ${className}`}>
      {/* Toolbar */}
      <div
        className="flex flex-wrap items-center gap-1 p-1.5 bg-gray-50 border-b border-gray-200"
        role="toolbar"
        aria-label={tLabel("storeSettings.richTextToolbar")}
      >
        <button
          type="button"
          className={toolBtnClass}
          onMouseDown={(e) => e.preventDefault()}
          onClick={toggleHeading}
          title={tLabel("storeSettings.richTextHeading")}
          aria-label={tLabel("storeSettings.richTextHeading")}
        >
          <Heading3 className="h-4 w-4" />
        </button>

        <div className="w-px h-5 bg-gray-200 mx-0.5" />

        <button
          type="button"
          className={toolBtnClass}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec("bold")}
          title={tLabel("storeSettings.richTextBold")}
          aria-label={tLabel("storeSettings.richTextBold")}
        >
          <Bold className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={toolBtnClass}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec("italic")}
          title={tLabel("storeSettings.richTextItalic")}
          aria-label={tLabel("storeSettings.richTextItalic")}
        >
          <Italic className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={toolBtnClass}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec("underline")}
          title={tLabel("storeSettings.richTextUnderline")}
          aria-label={tLabel("storeSettings.richTextUnderline")}
        >
          <Underline className="h-4 w-4" />
        </button>

        <div className="w-px h-5 bg-gray-200 mx-0.5" />

        <button
          type="button"
          className={toolBtnClass}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec("insertUnorderedList")}
          title={tLabel("storeSettings.richTextBulletList")}
          aria-label={tLabel("storeSettings.richTextBulletList")}
        >
          <List className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={toolBtnClass}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec("insertOrderedList")}
          title={tLabel("storeSettings.richTextNumberedList")}
          aria-label={tLabel("storeSettings.richTextNumberedList")}
        >
          <ListOrdered className="h-4 w-4" />
        </button>

        <div className="w-px h-5 bg-gray-200 mx-0.5" />

        <button
          type="button"
          className={toolBtnClass}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec("justifyLeft")}
          title={tLabel("storeSettings.richTextAlignLeft")}
          aria-label={tLabel("storeSettings.richTextAlignLeft")}
        >
          <AlignLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={toolBtnClass}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec("justifyCenter")}
          title={tLabel("storeSettings.richTextAlignCenter")}
          aria-label={tLabel("storeSettings.richTextAlignCenter")}
        >
          <AlignCenter className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={toolBtnClass}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec("justifyRight")}
          title={tLabel("storeSettings.richTextAlignRight")}
          aria-label={tLabel("storeSettings.richTextAlignRight")}
        >
          <AlignRight className="h-4 w-4" />
        </button>

        <div className="w-px h-5 bg-gray-200 mx-0.5" />

        {/* Text color dropdown */}
        <div className="relative">
          <button
            type="button"
            className={toolBtnClass}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setShowLinkInput(false);
              setShowColorPicker((prev) => !prev);
            }}
            title={tLabel("storeSettings.richTextColor")}
            aria-label={tLabel("storeSettings.richTextColor")}
          >
            <Palette className="h-4 w-4" />
          </button>
          {showColorPicker && (
            <div className="absolute top-9 start-0 z-20 flex items-center gap-1.5 p-2 rounded-lg bg-white border border-gray-200 shadow-lg">
              {TEXT_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    exec("foreColor", c.value);
                    setShowColorPicker(false);
                  }}
                  className="w-6 h-6 rounded-full border border-gray-300 hover:scale-110 transition-transform"
                  style={{ backgroundColor: c.value }}
                  aria-label={c.value}
                />
              ))}
            </div>
          )}
        </div>

        {/* Link buttons */}
        <button
          type="button"
          className={toolBtnClass}
          onMouseDown={(e) => e.preventDefault()}
          onClick={openLinkPopover}
          title={tLabel("storeSettings.richTextLink")}
          aria-label={tLabel("storeSettings.richTextLink")}
        >
          <Link2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={toolBtnClass}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec("unlink")}
          title={tLabel("storeSettings.richTextUnlink")}
          aria-label={tLabel("storeSettings.richTextUnlink")}
        >
          <Unlink className="h-4 w-4" />
        </button>

        <div className="w-px h-5 bg-gray-200 mx-0.5" />

        <button
          type="button"
          className={toolBtnClass}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec("removeFormat")}
          title={tLabel("storeSettings.richTextClear")}
          aria-label={tLabel("storeSettings.richTextClear")}
        >
          <RemoveFormatting className="h-4 w-4" />
        </button>
      </div>

      {/* Inline link URL bar */}
      {showLinkInput && (
        <div className="flex items-center gap-2 px-3 py-2 bg-blue-50/70 border-b border-blue-100">
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyLink();
              } else if (e.key === "Escape") {
                setShowLinkInput(false);
              }
            }}
            placeholder="https://example.com"
            className="flex-1 h-8 px-2.5 text-sm bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-primary"
            dir="ltr"
          />
          <button
            type="button"
            onClick={applyLink}
            className="h-8 px-3 text-xs font-medium rounded-md bg-primary text-white hover:opacity-90"
          >
            {tLabel("actions.save")}
          </button>
          <button
            type="button"
            onClick={() => setShowLinkInput(false)}
            className="h-8 px-2.5 text-xs font-medium rounded-md border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
          >
            {tLabel("actions.cancel")}
          </button>
        </div>
      )}

      {/* Editable content area */}
      <div className="relative">
        {isEmpty && placeholder && (
          <div
            className={`pointer-events-none absolute top-3 ${isRTL ? "right-3.5 text-right" : "left-3.5 text-left"} text-sm text-gray-400 select-none`}
          >
            {placeholder}
          </div>
        )}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          dir={isRTL ? "rtl" : "ltr"}
          onInput={emitChange}
          onBlur={emitChange}
          onPaste={handlePaste}
          data-testid="about-us-rich-editor"
          className={`min-h-[150px] max-h-[380px] overflow-y-auto px-3.5 py-3 text-sm text-gray-800 focus:outline-none leading-relaxed
            [&_h2]:text-xl [&_h2]:font-bold [&_h2]:my-2
            [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:my-2
            [&_p]:my-1.5
            [&_ul]:list-disc [&_ul]:ps-6 [&_ul]:my-2
            [&_ol]:list-decimal [&_ol]:ps-6 [&_ol]:my-2
            [&_li]:my-0.5
            [&_a]:text-primary [&_a]:underline`}
        />
      </div>
    </div>
  );
}
