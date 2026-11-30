<script>
  import "./tooltip-styles.css";
  import { getMultistyleDefaults  } from "../config.js";
  import { cn } from "../utils/cn.js";

  /** @type {{ style?: string, theme?: string, class?: string, [key: string]: any }} */


  let {
    style: styleProp,
    theme: themeProp,
    text = "",
    position = "top",
    children,
    class: className = "",
    ...rest
  } = $props();

  const _cfg = getMultistyleDefaults();


  const style = $derived(styleProp ?? _cfg.style);
  const theme = $derived(themeProp ?? _cfg.theme);

  const styleClass = $derived(`s-tooltip-${style}`);
  const themeClass = $derived(`theme-${theme}`);

  const uid = $props.id();
  const tooltipId = `tooltip-${uid}`;
  let visible = $state(false);
  let wrapperEl = $state(null);

  // Descriptions are not inherited, so point the actual focus target (the
  // wrapped button/link/field) at the tooltip, keeping any description it has.
  $effect(() => {
    if (!visible || !text || !wrapperEl) return;
    const target = wrapperEl.querySelector(
      "button, a[href], input, select, textarea, [tabindex]:not([tabindex='-1'])"
    );
    if (!target) return;
    const prev = target.getAttribute("aria-describedby");
    target.setAttribute("aria-describedby", prev ? `${prev} ${tooltipId}` : tooltipId);
    return () => {
      if (prev) target.setAttribute("aria-describedby", prev);
      else target.removeAttribute("aria-describedby");
    };
  });
</script>

<div
  bind:this={wrapperEl}
  class={cn("s-tooltip-wrapper", styleClass, themeClass, className)}
  onmouseenter={() => (visible = true)}
  onmouseleave={() => (visible = false)}
  onfocusin={() => (visible = true)}
  onfocusout={() => (visible = false)}
  onkeydown={(e) => { if (e.key === "Escape") visible = false; }}
  {...rest}
>
  {@render children?.()}
  {#if visible && text}
    <div id={tooltipId} class="s-tooltip tooltip-{position}" role="tooltip">{text}</div>
  {/if}
</div>