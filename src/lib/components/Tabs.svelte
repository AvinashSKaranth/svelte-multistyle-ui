<script>
  import "./tabs-styles.css";
  import { getMultistyleDefaults  } from "../config.js";
  import { cn } from "../utils/cn.js";

  /** @type {{ style?: string, theme?: string, class?: string, [key: string]: any }} */


  let {
    style: styleProp,
    theme: themeProp,
    tabs = [],
    active = $bindable(""),
    class: className = "",
    ...rest
  } = $props();

  const _cfg = getMultistyleDefaults();


  const style = $derived(styleProp ?? _cfg.style);
  const theme = $derived(themeProp ?? _cfg.theme);

  const styleClass = $derived(`s-tabs-${style}`);
  const themeClass = $derived(`theme-${theme}`);
  const hasActiveMatch = $derived(tabs.some((t) => t.id === active));

  function handleTabKeydown(e, idx) {
    if (!tabs || tabs.length === 0) return;
    let nextIdx = idx;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % tabs.length;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = tabs.length - 1;
    else return;
    e.preventDefault();
    active = tabs[nextIdx].id;
    const buttons = e.currentTarget.parentElement?.querySelectorAll('[role="tab"]');
    buttons?.[nextIdx]?.focus();
  }
</script>

<div class={cn("s-tabs", styleClass, themeClass, className)} role="tablist" {...rest}>
  {#each tabs as tab, idx}
    {@const isActive = active === tab.id || (!hasActiveMatch && idx === 0)}
    <button type="button"
      class="s-tab"
      class:active={active === tab.id}
      role="tab"
      aria-selected={active === tab.id}
      tabindex={isActive ? 0 : -1}
      onclick={() => (active = tab.id)}
      onkeydown={(e) => handleTabKeydown(e, idx)}
    >
      {tab.label}
    </button>
  {/each}
</div>