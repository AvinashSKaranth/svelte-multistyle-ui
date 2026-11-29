/**
 * HTML sanitizer for the custom editor.
 * Parses HTML, keeps allowed tags/attributes, removes forbidden tags entirely.
 */

const ALLOWED_TAGS = new Set([
  "p", "div", "span", "br", "b", "i", "strong", "em", "u", "s", "strike", "sup", "sub", "font",
  "ul", "ol", "li", "blockquote", "pre", "code",
  "table", "thead", "tbody", "tr", "td", "th", "caption",
  "figure", "figcaption", "img", "a", "iframe", "hr", "h1", "h2", "h3", "h4", "h5", "h6",
]);

const FORBIDDEN_TAGS = new Set([
  "script", "style", "object", "embed", "form", "input", "button", "textarea",
  "select", "option", "canvas", "svg", "math",
]);

const ALLOWED_ATTRS = new Set([
  "href", "title", "target", "rel",
  "src", "alt", "width", "height",
  "align", "style",
  "color", "face", "size",
  "colspan", "rowspan",
  "frameborder", "allowfullscreen",
]);

const ALLOWED_CSS_PROPS = new Set([
  "color", "background-color", "background", "font-family", "font-size",
  "text-align", "vertical-align", "line-height", "text-decoration",
  "font-weight", "font-style",
  "width", "height", "max-width", "max-height",
  "float", "margin", "margin-left", "margin-right", "padding",
  "border", "border-collapse", "border-spacing",
]);

const FORMAT_NORMALIZE_MAP = {
  strong: "b",
  em: "i",
  strike: "s",
};

export function sanitizeHTML(html, options = {}) {
  if (!html) return "";
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");
  cleanNode(doc.body);
  if (options.normalizeFormats !== false) {
    normalizeInlineFormats(doc.body);
  }
  return doc.body.innerHTML;
}

function normalizeInlineFormats(root) {
  // Convert <strong> → <b>, <em> → <i>, <strike> → <s>
  for (const [from, to] of Object.entries(FORMAT_NORMALIZE_MAP)) {
    const nodes = Array.from(root.querySelectorAll(from));
    for (const node of nodes) {
      const replacement = document.createElement(to);
      while (node.firstChild) {
        replacement.appendChild(node.firstChild);
      }
      node.parentNode.replaceChild(replacement, node);
    }
  }

  // Convert inline style-based formatting to semantic tags when possible.
  const spans = Array.from(root.querySelectorAll("span[style]"));
  for (const span of spans) {
    const style = span.style;
    let replacementTag = null;
    if (style.fontWeight === "bold" || Number(style.fontWeight) >= 700) {
      replacementTag = "b";
    } else if (style.fontStyle === "italic") {
      replacementTag = "i";
    } else if (style.textDecorationLine?.includes("line-through")) {
      replacementTag = "s";
    } else if (style.verticalAlign === "super") {
      replacementTag = "sup";
    } else if (style.verticalAlign === "sub") {
      replacementTag = "sub";
    }

    if (replacementTag) {
      const replacement = document.createElement(replacementTag);
      while (span.firstChild) {
        replacement.appendChild(span.firstChild);
      }
      span.parentNode.replaceChild(replacement, span);
    }
  }
}

function cleanNode(node) {
  const children = Array.from(node.childNodes);
  for (const child of children) {
    if (child.nodeType === Node.TEXT_NODE) continue;

    if (child.nodeType === Node.ELEMENT_NODE) {
      const tag = child.tagName.toLowerCase();

      if (FORBIDDEN_TAGS.has(tag)) {
        node.removeChild(child);
        continue;
      }

      if (tag === "iframe" && !isAllowedEmbedURL(child.getAttribute("src") || "")) {
        node.removeChild(child);
        continue;
      }

      if (!ALLOWED_TAGS.has(tag)) {
        // Clean children first, then unwrap the unknown tag so nested XSS payloads cannot bypass cleaning.
        cleanNode(child);
        const parent = child.parentNode;
        while (child.firstChild) {
          parent.insertBefore(child.firstChild, child);
        }
        parent.removeChild(child);
        continue;
      }

      // Clean attributes.
      const attrs = Array.from(child.attributes);
      for (const attr of attrs) {
        const attrName = attr.name.toLowerCase();
        if (!ALLOWED_ATTRS.has(attrName)) {
          child.removeAttribute(attr.name);
          continue;
        }
        if (attrName === "style") {
          child.setAttribute("style", sanitizeInlineStyles(attr.value));
        } else if (attrName === "href") {
          const safeHref = tag === "a" ? sanitizeURL(attr.value) : "";
          if (safeHref) child.setAttribute("href", safeHref);
          else child.removeAttribute("href");
        } else if (attrName === "src") {
          let safeSrc = "";
          if (tag === "img") safeSrc = sanitizeURL(attr.value, { allowDataImage: true });
          else if (tag === "iframe") safeSrc = isAllowedEmbedURL(attr.value) ? sanitizeURL(attr.value) : "";
          if (safeSrc) child.setAttribute("src", safeSrc);
          else child.removeAttribute("src");
        }
      }

      if (tag === "a" && child.getAttribute("target") === "_blank") {
        child.setAttribute("rel", "noopener noreferrer");
      }

      cleanNode(child);
    } else {
      // Remove comments and other non-element/text nodes.
      node.removeChild(child);
    }
  }
}

function sanitizeInlineStyles(styleValue) {
  if (!styleValue) return "";
  const declarations = styleValue.split(";");
  const cleaned = [];
  for (const decl of declarations) {
    const colonIdx = decl.indexOf(":");
    if (colonIdx === -1) continue;
    const prop = decl.slice(0, colonIdx).trim().toLowerCase();
    const value = decl.slice(colonIdx + 1).trim();
    if (
      ALLOWED_CSS_PROPS.has(prop) &&
      value &&
      !/javascript:|expression\s*\(|url\s*\(|-moz-binding|behavior\s*:/i.test(value)
    ) {
      cleaned.push(`${prop}: ${value}`);
    }
  }
  return cleaned.join("; ");
}

const ALLOWED_URL_SCHEMES = new Set(["http:", "https:", "mailto:", "tel:"]);
const ALLOWED_EMBED_HOSTS = new Set([
  "www.youtube.com",
  "youtube.com",
  "www.youtube-nocookie.com",
  "player.vimeo.com",
]);
const SAFE_DATA_IMAGE_RE = /^data:image\/(?:png|jpe?g|gif|webp|avif);base64,[a-z0-9+/=\s]+$/i;

export function isAllowedEmbedURL(url) {
  const safe = sanitizeURL(url);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    return parsed.protocol === "https:" && ALLOWED_EMBED_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function sanitizeURL(url, { allowDataImage = false } = {}) {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();
  if (!trimmed) return "";

  // Strip control characters and whitespace when inspecting the scheme to block obfuscated `java\nscript:` etc.
  const normalized = trimmed.replace(/[\u0000-\u0020\u007F]+/g, "");
  if (!normalized) return "";

  if (allowDataImage && SAFE_DATA_IMAGE_RE.test(normalized)) {
    return trimmed;
  }

  // Reject protocol-relative //host URLs
  if (normalized.startsWith("//")) return "";

  // Allow relative paths (e.g. /foo, ./bar, ../baz, #anchor, ?query) without protocol-relative //
  if (/^(\/(?!\/)|\.\/|\.\.\/|#|\?)/.test(normalized)) {
    return trimmed;
  }

  // Scheme-less relative path (no colon before first slash/query/hash)
  const colonIdx = normalized.indexOf(":");
  const slashIdx = normalized.search(/[/?#]/);
  if (colonIdx === -1 || (slashIdx !== -1 && slashIdx < colonIdx)) {
    return trimmed;
  }

  const scheme = normalized.slice(0, colonIdx + 1).toLowerCase();
  if (ALLOWED_URL_SCHEMES.has(scheme)) {
    return trimmed;
  }
  return "";
}

export function plainTextFromHTML(html) {
  const div = document.createElement("div");
  div.innerHTML = html;
  return div.textContent || "";
}
