<script>
  import "./modal-styles.css";
  import { getMultistyleDefaults  } from "../config.js";
  import { fade, scale } from "svelte/transition";
  import { portal } from "../actions/portal.js";
  import { dialog } from "../actions/dialog.js";
  import { cn } from "../utils/cn.js";

  /** @type {{ style?: string, theme?: string, class?: string, [key: string]: any }} */


  let {
    style: styleProp,
    theme: themeProp,
    open = $bindable(false),
    title = "",
    size = "medium",
    children,
    onclose,
    onclick: onclickProp,
    class: className = "",
    ...rest
  } = $props();

  const _cfg = getMultistyleDefaults();


  const style = $derived(styleProp ?? _cfg.style);
  const theme = $derived(themeProp ?? _cfg.theme);

  const styleClass = $derived(`s-modal-${style}`);
  const themeClass = $derived(`theme-${theme}`);
  const sizeClass = $derived(`s-modal-${size}`);
  const uid = $props.id();
  const titleId = `modal-title-${uid}`;

  function handleClose() {
    open = false;
    onclose?.();
  }

  function handleBackdrop(e) {
    if (e.target === e.currentTarget) handleClose();
  }
</script>

{#if open}
  <div
    use:portal
    use:dialog={{ onclose: handleClose }}
    class={cn("s-modal-overlay", styleClass, themeClass, className)}
    transition:fade={{ duration: 200 }}
    onclick={(e) => { handleBackdrop(e); onclickProp?.(e); }}
    role="presentation"
  >
    <div
      class="s-modal {sizeClass}"
      transition:scale={{ start: 0.95, duration: 200 }}
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? titleId : undefined}
      {...rest}
    >
      <div class="s-modal-header">
        <h2 id={titleId} class="s-modal-title">{title}</h2>
        <button type="button" class="s-modal-close" onclick={handleClose} aria-label="Close"
          >&times;</button
        >
      </div>
      <div class="s-modal-body">
        {@render children?.()}
      </div>
    </div>
  </div>
{/if}
