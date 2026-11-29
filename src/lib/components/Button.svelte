<script>
  import "./button-styles.css";
  import { defaults, iconClass } from "../config.js";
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
    class: className = "",
    ...rest
  } = $props();

  const style = $derived(styleProp ?? defaults.style);
  const theme = $derived(themeProp ?? defaults.theme);

  const styleClass = $derived(`s-button-${style}`);
  const themeClass = $derived(`theme-${theme}`);
  const variantClass = $derived(`btn-${variant}`);
  const presetClass = $derived(`btn-${preset}`);
  const sizeClass = $derived(`btn-${size}`);
</script>

<button
  {type}
  class={cn("s-button", styleClass, themeClass, variantClass, presetClass, sizeClass, className)}
  {disabled}
  {onclick}
  {...rest}
>
  {#if icon}<span class="s-button-icon {iconClass}">{icon}</span>{/if}
  {@render children?.()}
</button>