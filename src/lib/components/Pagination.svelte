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

  const pages = $derived(() => {
    const p = [];
    for (let i = 1; i <= totalPages; i++) p.push(i);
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
  {#each pages() as page}
    <button
      type="button"
      class="s-pagination-btn"
      class:active={page === current}
      onclick={() => (current = page)}>{page}</button
    >
  {/each}
  <button
    type="button"
    class="s-pagination-btn"
    disabled={current >= totalPages}
    onclick={() => current++}
    aria-label="Next">&raquo;</button
  >
</nav>