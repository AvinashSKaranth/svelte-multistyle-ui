/**
 * Reactive global defaults for svelte-multistyle-ui.
 *
 * These must live in a `.svelte.js` file so Svelte 5 runes work at module scope.
 * Import through `config.js` for a clean public API.
 */
import { getContext, setContext } from "svelte";
import { styleFonts } from "./themes/fonts.js";

const MULTISTYLE_CTX = Symbol("svelte-multistyle-ui");
let initialized = false;

/**
 * Shared reactive default style/theme/mode/font. Mutate properties (do not
 * reassign the object) so every component that reads `defaults.style` /
 * `defaults.theme` / `defaults.mode` / `defaults.font` reacts to changes.
 */
export const defaults = $state({
  style: "material",
  theme: "default",
  mode: "system",
  font: "auto",
  systemDark: false,
});

/**
 * Icon library class used to render icon names.
 * Change this to match your icon library's CSS class
 * (e.g., "material-icons", "fas", "fa-regular").
 */
export const iconClass = "material-symbols-outlined";

if (typeof window !== "undefined") {
  defaults.systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", (e) => {
    defaults.systemDark = e.matches;
    if (initialized) applyModeToRoot(defaults.mode);
  });
}

/**
 * Sync the per-style default font class and the inline --t-font override onto
 * the document root. Called by initMultistyleUI; safe to call repeatedly.
 * - A `font` value of "auto" (or omitted) lets the `.ms-font-<style>` class win
 *   (the style's design-guideline default).
 * - Any other `font` value is treated as a CSS font-family stack and written
 *   inline on <html>, overriding the class.
 * @param {string} style
 * @param {string} font
 */
function applyFontToRoot(style, font) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  // refresh the per-style font class so the style default tracks defaults.style
  for (const c of [...root.classList]) {
    if (c.startsWith("ms-font-")) root.classList.remove(c);
  }
  const styleFont = styleFonts[style];
  if (styleFont) root.classList.add(`ms-font-${style}`);
  // inline override wins over the class; clear it when back to auto
  if (font && font !== "auto") {
    root.style.setProperty("--t-font", font);
  } else {
    root.style.removeProperty("--t-font");
  }
}

function applyModeToRoot(mode) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const isDark = mode === "dark" || (mode === "system" && defaults.systemDark);
  root.classList.toggle("dark", isDark);
  root.classList.toggle("light", !isDark);
}

/**
 * Resolve the active defaults: the per-request context during SSR, the shared
 * reactive `defaults` object in the browser.
 */
export function getMultistyleDefaults() {
  try {
    return getContext(MULTISTYLE_CTX) || defaults;
  } catch {
    return defaults;
  }
}

/**
 * Set the global default style, theme, mode and/or font for all components.
 * Safe to call again at any time (event handler, effect) to switch at runtime.
 *
 * @param {Object} [options]
 * @param {string} [options.style="material"] - visual design system
 * @param {string} [options.theme="default"] - color theme preset
 * @param {string} [options.mode="system"] - color mode: "system", "light", or "dark"
 * @param {string} [options.font="auto"] - font-family stack, or "auto" to use
 *   the style's design-guideline default (material→Roboto, fluent→Segoe UI,
 *   carbon→IBM Plex Sans, …). A specific stack is applied as `--t-font` on
 *   <html> so every component inherits it.
 */
export function initMultistyleUI({ style = "material", theme = "default", mode = "system", font = "auto" } = {}) {
  const isBrowser = typeof window !== "undefined";
  if (isBrowser) {
    // One app per page: the shared reactive object is the single source of truth,
    // so later calls from handlers/effects reach every component.
    Object.assign(defaults, { style, theme, mode, font });
    initialized = true;
    applyFontToRoot(style, font);
    applyModeToRoot(mode);
  }
  try {
    // During component init, expose the config to descendants. On the server this
    // is a per-request object (no cross-request leak, correct SSR markup).
    const existing = getContext(MULTISTYLE_CTX);
    if (existing) Object.assign(existing, { style, theme, mode, font });
    else setContext(MULTISTYLE_CTX, isBrowser ? defaults : { style, theme, mode, font, systemDark: false });
  } catch {
    // Called outside component initialization — `defaults` is already updated.
  }
}
