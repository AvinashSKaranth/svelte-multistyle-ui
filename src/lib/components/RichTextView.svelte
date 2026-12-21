<script>
  import { sanitizeHtml } from "../utils/sanitize.js";
  import { cn } from "../utils/cn.js";

  /** @type {{ html?: string, class?: string, [key: string]: any }} */
  let {
    html = "",
    class: className = "",
    ...rest
  } = $props();

  const safeHtml = $derived(sanitizeHtml(html));
</script>

<div class={cn("s-richtext-view", className)} {...rest}>
  {@html safeHtml}
</div>
