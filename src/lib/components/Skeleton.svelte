<script>
  import "./skeleton-styles.css";
  import { getMultistyleDefaults  } from "../config.js";
  import { cn } from "../utils/cn.js";

  /** @type {{ style?: string, theme?: string, class?: string, [key: string]: any }} */


  let {
    style: styleProp,
    theme: themeProp,
    variant = "text",
    width = "100%",
    height = "",
    class: className = "",
    ...rest
  } = $props();

  const _cfg = getMultistyleDefaults();


  const style = $derived(styleProp ?? _cfg.style);
  const theme = $derived(themeProp ?? _cfg.theme);

  const styleClass = $derived(`s-skeleton-${style}`);
  const themeClass = $derived(`theme-${theme}`);
</script>

<div
  class={cn("s-skeleton", styleClass, themeClass, `skeleton-${variant}`, className)}
  style="width: {width}; {height ? `height: ${height}` : ''}"
  aria-hidden="true"
  {...rest}
></div>