<script>
  import "./spinner-styles.css";
  import { getMultistyleDefaults  } from "../config.js";
  import { cn } from "../utils/cn.js";

  /** @type {{ style?: string, theme?: string, class?: string, [key: string]: any }} */


  let {
    style: styleProp,
    theme: themeProp,
    size = "md",
    class: className = "",
    ...rest
  } = $props();

  const _cfg = getMultistyleDefaults();


  const style = $derived(styleProp ?? _cfg.style);
  const theme = $derived(themeProp ?? _cfg.theme);

  const styleClass = $derived(`s-spinner-${style}`);
  const themeClass = $derived(`theme-${theme}`);
  const sizeClass = $derived(`spinner-${size}`);
</script>

<div
  class={cn("s-spinner", styleClass, themeClass, sizeClass, className)}
  role="status"
  aria-label="Loading"
  {...rest}
>
  <div class="s-spinner-circle"></div>
</div>