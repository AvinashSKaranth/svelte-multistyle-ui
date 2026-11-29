<script>
  import "./card-styles.css";
  import { getMultistyleDefaults  } from "../config.js";
  import { cn } from "../utils/cn.js";

  /** @type {{ style?: string, theme?: string, class?: string, [key: string]: any }} */


  let {
    style: styleProp,
    theme: themeProp,
    children,
    padding = "md",
    elevated = false,
    class: className = "",
    ...rest
  } = $props();

  const _cfg = getMultistyleDefaults();


  const style = $derived(styleProp ?? _cfg.style);
  const theme = $derived(themeProp ?? _cfg.theme);

  const styleClass = $derived(`s-card-${style}`);
  const themeClass = $derived(`theme-${theme}`);
  const padClass = $derived(`card-pad-${padding}`);
</script>

<div
  class={cn("s-card", styleClass, themeClass, padClass, className)}
  class:elevated
  {...rest}
>
  {@render children?.()}
</div>