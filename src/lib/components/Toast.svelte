<script>
  import "./toast-styles.css";
  import { getMultistyleDefaults, iconClass  } from "../config.js";
  import { fly } from "svelte/transition";
  import { cn } from "../utils/cn.js";

  /** @type {{ style?: string, theme?: string, class?: string, [key: string]: any }} */


  let {
    style: styleProp,
    theme: themeProp,
    toasts = $bindable([]),
    position = "top-right",
    duration = 4000,
    class: className = "",
    ...rest
  } = $props();

  const _cfg = getMultistyleDefaults();


  const style = $derived(styleProp ?? _cfg.style);
  const theme = $derived(themeProp ?? _cfg.theme);
  const styleClass = $derived(`s-toast-${style}`);
  const themeClass = $derived(`theme-${theme}`);

  const icons = {
    info: "ℹ",
    success: "✓",
    warning: "⚠",
    error: "✕"
  };

  const flyParams = {
    "top-right":    { x: 20, y: -20 },
    "top-left":     { x: -20, y: -20 },
    "top-center":   { x: 0, y: -20 },
    "bottom-right": { x: 20, y: 20 },
    "bottom-left":  { x: -20, y: 20 },
    "bottom-center":{ x: 0, y: 20 }
  };

  function removeToast(id) {
    toasts = toasts.filter(t => t.id !== id);
  }

  function handleDismiss(id, e) {
    e.stopPropagation();
    removeToast(id);
  }

  const activeTimers = new Map();
  $effect(() => {
    const currentIds = new Set(toasts.map(t => t.id));
    for (const [id, timer] of activeTimers) {
      if (!currentIds.has(id)) {
        clearTimeout(timer);
        activeTimers.delete(id);
      }
    }
    for (const t of toasts) {
      const ms = t.duration ?? duration;
      if (ms > 0 && !activeTimers.has(t.id)) {
        const timer = setTimeout(() => {
          activeTimers.delete(t.id);
          removeToast(t.id);
        }, ms);
        activeTimers.set(t.id, timer);
      }
    }
  });

  $effect(() => {
    return () => {
      for (const timer of activeTimers.values()) clearTimeout(timer);
      activeTimers.clear();
    };
  });
</script>

<div
  class={cn("s-toast-container", `toast-${position}`, styleClass, themeClass, className)}
  {...rest}
>
  {#each toasts as toast (toast.id)}
    {#key toast.id}
      <div
        class="s-toast s-toast-{toast.preset} {styleClass} {themeClass}"
        transition:fly={{
          ...flyParams[position],
          duration: 300,
          opacity: 0
        }}
        role={toast.preset === "error" ? "alert" : "status"}
      >
        <span class="s-toast-icon">
          {#if toast.icon}
            {#if toast.icon.length === 1}
              {toast.icon}
            {:else}
              <span class={iconClass}>{toast.icon}</span>
            {/if}
          {:else}
            {icons[toast.preset] ?? "\u2139"}
          {/if}
        </span>
        <div class="s-toast-content">
          {#if toast.title}
            <div class="s-toast-title">{toast.title}</div>
          {/if}
          <div class="s-toast-message">{toast.message}</div>
        </div>
        <button type="button"
          class="s-toast-close"
          onclick={(e) => handleDismiss(toast.id, e)}
          aria-label="Dismiss"
        >&times;</button>
        {#if (toast.duration ?? duration) > 0}
          <div
            class="s-toast-progress"
            style="animation-duration: {toast.duration ?? duration}ms"
          ></div>
        {/if}
      </div>
    {/key}
  {/each}
</div>
