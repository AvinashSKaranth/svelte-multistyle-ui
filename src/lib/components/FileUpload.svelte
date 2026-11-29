<script>
  import "./fileupload-styles.css";
  import { defaults } from "../config.js";
  import { cn } from "../utils/cn.js";

  /** @type {{ style?: string, theme?: string, class?: string, [key: string]: any }} */


  let {
    style: styleProp,
    theme: themeProp,
    files = $bindable([]),
    accept = "",
    multiple = false,
    disabled = false,
    label = "Drop files or click to upload",
    onchange,
    class: className = "",
    ...rest
  } = $props();

  const style = $derived(styleProp ?? defaults.style);
  const theme = $derived(themeProp ?? defaults.theme);

  const styleClass = $derived(`s-fileupload-${style}`);
  const themeClass = $derived(`theme-${theme}`);

  let dragging = $state(false);

  function matchesAccept(file) {
    if (!accept) return true;
    const tokens = accept.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (tokens.length === 0) return true;
    const name = (file.name || "").toLowerCase();
    const mime = (file.type || "").toLowerCase();
    return tokens.some((t) => {
      if (t.startsWith(".")) return name.endsWith(t);
      if (t.endsWith("/*")) return mime.startsWith(t.slice(0, -1));
      return mime === t;
    });
  }

  function applyFiles(rawList) {
    if (disabled) return;
    let next = Array.from(rawList || []).filter(matchesAccept);
    if (!multiple && next.length > 1) next = [next[0]];
    files = next;
    onchange?.(files);
  }

  function handleChange(e) {
    applyFiles(e.target.files);
  }

  function handleDrop(e) {
    e.preventDefault();
    dragging = false;
    if (disabled) return;
    applyFiles(e.dataTransfer?.files);
  }
</script>

<div
  class={cn("s-fileupload", styleClass, themeClass, className)}
  class:dragging
  class:disabled
  ondragover={(e) => {
    e.preventDefault();
    if (!disabled) dragging = true;
  }}
  ondragleave={() => (dragging = false)}
  ondrop={handleDrop}
  {...rest}
>
  <input
    type="file"
    {accept}
    {multiple}
    {disabled}
    onchange={handleChange}
    class="s-fileupload-input"
  />
  <div class="s-fileupload-content">
    <svg
      class="s-fileupload-icon"
      width="32"
      height="32"
      viewBox="0 0 24 24"
      fill="none"
      stroke="#64748b"
      stroke-width="2"
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline
        points="17 8 12 3 7 8"
      /><line x1="12" y1="3" x2="12" y2="15" />
    </svg>
    <span class="s-fileupload-label">{label}</span>
    {#if files.length}
      <span class="s-fileupload-hint"
        >{files.length} file{files.length > 1 ? "s" : ""} selected</span
      >
    {/if}
  </div>
</div>