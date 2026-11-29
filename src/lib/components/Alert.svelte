<script>
  import "./alert-styles.css";
  import { getMultistyleDefaults, iconClass  } from "../config.js";
  import { slide } from "svelte/transition";
  import { cn } from "../utils/cn.js";

  /** @type {{ style?: string, theme?: string, class?: string, [key: string]: any }} */


  let {
    style: styleProp,
    theme: themeProp,
    preset = "info",
    title = "",
    icon: iconProp,
    children,
    dismissible = false,
    class: className = "",
    ...rest
  } = $props();

  const _cfg = getMultistyleDefaults();


  const style = $derived(styleProp ?? _cfg.style);
  const theme = $derived(themeProp ?? _cfg.theme);

  const styleClass = $derived(`s-alert-${style}`);
  const themeClass = $derived(`theme-${theme}`);

  const defaultIcons = {
    info: "ℹ",
    success: "✓",
    warning: "⚠",
    error: "✕"
  };

  const icon = $derived(iconProp ?? defaultIcons[preset] ?? null);
  const iconEl = $derived(icon && icon.length === 1 ? icon : null);
  const iconName = $derived(icon && icon.length > 1 ? icon : null);

  let visible = $state(true);
</script>

{#if visible}
  <div
    class={cn("s-alert", styleClass, themeClass, `s-alert-${preset}`, className)}
    role={preset === "error" ? "alert" : "status"}
    transition:slide={{ duration: 200 }}
    {...rest}
  >
    {#if iconEl}
      <span class="s-alert-icon">{iconEl}</span>
    {:else if iconName}
      <span class="s-alert-icon {iconClass}">{iconName}</span>
    {/if}
    <div class="s-alert-content">
      {#if title}<strong class="s-alert-title">{title}</strong>{/if}
      <div class="s-alert-body">{@render children?.()}</div>
    </div>
    {#if dismissible}
      <button type="button"
        class="s-alert-dismiss"
        onclick={() => (visible = false)}
        aria-label="Dismiss">&times;</button
      >
    {/if}
  </div>
{/if}