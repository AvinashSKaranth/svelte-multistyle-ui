<script>
  import "./pagination-styles.css";
  import { getMultistyleDefaults  } from "../config.js";
  import { cn } from "../utils/cn.js";

  /** @type {{ style?: string, theme?: string, class?: string, [key: string]: any }} */


  let {
    style: styleProp,
    theme: themeProp,
    total = 0,
    perPage = 10,
    current = $bindable(1),
    class: className = "",
    ...rest
  } = $props();

  const _cfg = getMultistyleDefaults();


  const style = $derived(styleProp ?? _cfg.style);
  const theme = $derived(themeProp ?? _cfg.theme);

  const styleClass = $derived(`s-pagination-${style}`);
  const themeClass = $derived(`theme-${theme}`);
  const safePerPage = $derived(Math.max(1, Number(perPage) || 1));
  const totalPages = $derived(Math.max(0, Math.ceil(total / safePerPage)));

  $effect(() => {
    if (totalPages > 0 && current > totalPages) current = totalPages;
    else if (current < 1) current = 1;
  });

  // First, last and a window around the current page; null marks a gap.
  const pages = $derived.by(() => {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
    const start = Math.max(2, current - 1);
    const end = Math.min(totalPages - 1, current + 1);
    const p = [1];
    if (start > 2) p.push(null);
    for (let i = start; i <= end; i++) p.push(i);
    if (end < totalPages - 1) p.push(null);
    p.push(totalPages);
    return p;
  });
</script>

<nav
  class={cn("s-pagination", styleClass, themeClass, className)}
  aria-label="Pagination"
  {...rest}
>
  <button
    type="button"
    class="s-pagination-btn"
    disabled={current <= 1}
    onclick={() => current--}
    aria-label="Previous">&laquo;</button
  >
  {#each pages as page}
    {#if page === null}
      <span class="s-pagination-ellipsis" aria-hidden="true" style="padding:0 4px;opacity:0.6;">&hellip;</span>
    {:else}
      <button
        type="button"
        class="s-pagination-btn"
        class:active={page === current}
        aria-current={page === current ? "page" : undefined}
        aria-label="Page {page}"
        onclick={() => (current = page)}>{page}</button
      >
    {/if}
  {/each}
  <button
    type="button"
    class="s-pagination-btn"
    disabled={current >= totalPages}
    onclick={() => current++}
    aria-label="Next">&raquo;</button
  >
</nav>