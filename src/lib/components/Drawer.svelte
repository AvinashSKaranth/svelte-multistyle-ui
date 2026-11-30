<script>
  import "./drawer-styles.css";
  import { getMultistyleDefaults  } from "../config.js";
  import { fade } from "svelte/transition";
  import { portal } from "../actions/portal.js";
  import { dialog } from "../actions/dialog.js";
  import { cn } from "../utils/cn.js";

  /** @type {{ style?: string, theme?: string, class?: string, [key: string]: any }} */


  let {
    style: styleProp,
    theme: themeProp,
    position = "left",
    open = $bindable(false),
    title = "",
    showClose = true,
    children,
    onclose,
    class: className = "",
    ...rest
  } = $props();

  const _cfg = getMultistyleDefaults();


  const style = $derived(styleProp ?? _cfg.style);
  const theme = $derived(themeProp ?? _cfg.theme);
  const styleClass = $derived(`s-drawer-${style}`);
  const themeClass = $derived(`theme-${theme}`);
  const uid = $props.id();
  const titleId = `drawer-title-${uid}`;

  function handleClose() {
    open = false;
    onclose?.();
  }

  function handleBackdrop(e) {
    if (e.target === e.currentTarget) handleClose();
  }

  // Custom slide transition per position
  function slideTransition(node) {
    const rect = node.getBoundingClientRect();
    let x = 0, y = 0;

    switch (position) {
      case "left":   x = -rect.width; break;
      case "right":  x = rect.width; break;
      case "top":    y = -rect.height; break;
      case "bottom": y = rect.height; break;
    }

    return {
      duration: 300,
      easing: (t) => 1 - Math.pow(1 - t, 3),
      css: (t, u) => `transform: translate(${x * u}px, ${y * u}px); opacity: ${1 - u * 0.3};`
    };
  }
</script>

{#if open}
  <div
    use:portal
    use:dialog={{ onclose: handleClose }}
    class="s-drawer-overlay"
    transition:fade={{ duration: 200 }}
    onclick={handleBackdrop}
    role="presentation"
  >
    <div
      class={cn("s-drawer", styleClass, themeClass, `drawer-${position}`, className)}
      transition:slideTransition
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? titleId : undefined}
      {...rest}
    >
      {#if title || showClose}
        <div class="s-drawer-header" style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;">
          {#if title}<h3 id={titleId} class="s-drawer-title" style="margin:0;font-size:16px;font-weight:600;">{title}</h3>{:else}<span></span>{/if}
          {#if showClose}<button type="button" class="s-drawer-close" onclick={handleClose} aria-label="Close" style="background:none;border:none;font-size:20px;line-height:1;cursor:pointer;color:inherit;">&times;</button>{/if}
        </div>
      {/if}
      {@render children?.()}
    </div>
  </div>
{/if}
