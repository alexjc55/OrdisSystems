const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "div",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "h2",
  "h3",
  "ul",
  "ol",
  "li",
  "a",
  "span",
  "font",
]);

const DROP_WITH_CONTENT_TAGS = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "form",
  "input",
  "button",
  "textarea",
  "select",
  "svg",
  "math",
  "noscript",
  "template",
]);

const SAFE_COLOR_RE =
  /^(#[0-9a-fA-F]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)|rgba\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*(0|1|0?\.\d+)\s*\)|hsl\(\s*\d{1,3}\s*,\s*\d{1,3}%\s*,\s*\d{1,3}%\s*\))$/;

const SAFE_ALIGN = new Set(["left", "center", "right", "start", "end", "justify"]);

function isSafeHref(raw: string): boolean {
  const value = raw.trim();
  if (!value) return false;
  if (value.startsWith("/") || value.startsWith("#")) return true;
  try {
    const parsed = new URL(value);
    return (
      parsed.protocol === "http:" ||
      parsed.protocol === "https:" ||
      parsed.protocol === "mailto:" ||
      parsed.protocol === "tel:"
    );
  } catch {
    return false;
  }
}

function sanitizeInlineStyle(el: Element): string {
  const parts: string[] = [];
  const rawStyle = el.getAttribute("style") || "";
  for (const decl of rawStyle.split(";")) {
    const colonIdx = decl.indexOf(":");
    if (colonIdx === -1) continue;
    const prop = decl.slice(0, colonIdx).trim().toLowerCase();
    const val = decl.slice(colonIdx + 1).trim();
    if (prop === "color" && SAFE_COLOR_RE.test(val)) {
      parts.push(`color: ${val}`);
    } else if (prop === "text-align" && SAFE_ALIGN.has(val.toLowerCase())) {
      parts.push(`text-align: ${val.toLowerCase()}`);
    }
  }
  return parts.join("; ");
}

function sanitizeNode(node: Node, doc: Document): Node | null {
  if (node.nodeType === Node.TEXT_NODE) {
    return doc.createTextNode(node.textContent || "");
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }

  const el = node as Element;
  const tag = el.tagName.toLowerCase();

  if (DROP_WITH_CONTENT_TAGS.has(tag)) {
    return null;
  }

  if (!ALLOWED_TAGS.has(tag)) {
    const fragment = doc.createDocumentFragment();
    for (const child of Array.from(el.childNodes)) {
      const cleanChild = sanitizeNode(child, doc);
      if (cleanChild) fragment.appendChild(cleanChild);
    }
    return fragment;
  }

  const outTag = tag === "font" ? "span" : tag;
  const out = doc.createElement(outTag);

  if (tag === "font") {
    const fontColor = (el.getAttribute("color") || "").trim();
    if (SAFE_COLOR_RE.test(fontColor)) {
      out.setAttribute("style", `color: ${fontColor}`);
    }
  } else {
    const safeStyle = sanitizeInlineStyle(el);
    if (safeStyle) {
      out.setAttribute("style", safeStyle);
    }
  }

  if (outTag === "a") {
    const href = (el.getAttribute("href") || "").trim();
    if (isSafeHref(href)) {
      out.setAttribute("href", href);
      if (href.startsWith("http://") || href.startsWith("https://")) {
        out.setAttribute("target", "_blank");
        out.setAttribute("rel", "noopener noreferrer");
      }
    }
  }

  for (const child of Array.from(el.childNodes)) {
    const cleanChild = sanitizeNode(child, doc);
    if (cleanChild) out.appendChild(cleanChild);
  }

  return out;
}

/**
 * Sanitizes rich text HTML for safe storage and rendering in About Us.
 * Allows only basic formatting tags, safe colors/alignment, and http/https/mailto/tel links.
 */
export function sanitizeRichText(input: string): string {
  if (!input || typeof input !== "string") return "";
  if (typeof DOMParser === "undefined") {
    return input.replace(/<[^>]*>/g, "");
  }
  const parser = new DOMParser();
  const parsed = parser.parseFromString(`<div>${input}</div>`, "text/html");
  const root = parsed.body.firstElementChild;
  if (!root) return "";

  const outDoc = document.implementation.createHTMLDocument("");
  const container = outDoc.createElement("div");
  for (const child of Array.from(root.childNodes)) {
    const clean = sanitizeNode(child, outDoc);
    if (clean) container.appendChild(clean);
  }
  return container.innerHTML;
}

/**
 * Checks whether an HTML or plain-text string has visible non-whitespace text.
 */
export function hasRichTextContent(input: string): boolean {
  if (!input || typeof input !== "string") return false;
  const textOnly = input
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .trim();
  return textOnly.length > 0;
}

/**
 * Returns true when input contains HTML markup tags (as opposed to legacy plain text).
 */
export function containsHtmlMarkup(input: string): boolean {
  return /<\/?[a-z][\s\S]*>/i.test(input);
}
