<script>
  import "./iconbutton-styles.css";
  import { getMultistyleDefaults, iconClass  } from "../config.js";
  import { cn } from "../utils/cn.js";

  /** @type {{ style?: string, theme?: string, class?: string, [key: string]: any }} */


  let {
    style: styleProp,
    theme: themeProp,
    variant = "filled",
    preset = "primary",
    size = "md",
    type = "button",
    disabled = false,
    icon,
    children,
    onclick,
    ariaLabel = "",
    class: className = "",
    ...rest
  } = $props();

  const _cfg = getMultistyleDefaults();


  const style = $derived(styleProp ?? _cfg.style);
  const theme = $derived(themeProp ?? _cfg.theme);

  const styleClass = $derived(`s-iconbtn-${style}`);
  const themeClass = $derived(`theme-${theme}`);
  const variantClass = $derived(`ibtn-${variant}`);
  const presetClass = $derived(`ibtn-${preset}`);
  const sizeClass = $derived(`ibtn-${size}`);
</script>

<button
  {type}
  class={cn("s-iconbtn", styleClass, themeClass, variantClass, presetClass, sizeClass, className)}
  {disabled}
  {onclick}
  aria-label={ariaLabel || undefined}
  {...rest}
>
  {#if icon}
    <span class="{iconClass}">{icon}</span>
  {:else}
    {@render children?.()}
  {/if}
</button>