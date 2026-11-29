<script>
  import "./avatar-styles.css";
  import { getMultistyleDefaults  } from "../config.js";
  import { cn } from "../utils/cn.js";

  /** @type {{ style?: string, theme?: string, class?: string, [key: string]: any }} */


  let {
    style: styleProp,
    theme: themeProp,
    src = "",
    alt = "",
    size = "md",
    fallback = "",
    class: className = "",
    ...rest
  } = $props();

  const _cfg = getMultistyleDefaults();


  const style = $derived(styleProp ?? _cfg.style);
  const theme = $derived(themeProp ?? _cfg.theme);

  const styleClass = $derived(`s-avatar-${style}`);
  const themeClass = $derived(`theme-${theme}`);
  const sizeClass = $derived(`avatar-${size}`);

  let imgError = $state(false);
  $effect(() => {
    src;
    imgError = false;
  });
</script>

<div class={cn("s-avatar", styleClass, themeClass, sizeClass, className)} {...rest}>
  {#if src && !imgError}
    <img {src} {alt} onerror={() => (imgError = true)} />
  {:else}
    <span class="avatar-fallback">{fallback}</span>
  {/if}
</div>