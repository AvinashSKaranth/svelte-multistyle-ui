<script>
  import "./buttongroup-styles.css";
  import { getMultistyleDefaults  } from "../config.js";
  import { cn } from "../utils/cn.js";

  /** @type {{ style?: string, theme?: string, class?: string, [key: string]: any }} */


  let {
    style: styleProp,
    theme: themeProp,
    variant = "outlined",
    size = "md",
    items = [],
    value = $bindable(""),
    orientation = "horizontal",
    class: className = "",
    ...rest
  } = $props();

  const _cfg = getMultistyleDefaults();


  const style = $derived(styleProp ?? _cfg.style);
  const theme = $derived(themeProp ?? _cfg.theme);
  const styleClass = $derived(`s-btn-group-${style}`);
  const themeClass = $derived(`theme-${theme}`);

  function handleClick(item) {
    value = item.value;
    item.onclick?.();
  }
</script>

<div
  class={cn("s-btn-group", styleClass, themeClass, `btn-group-${orientation}`, `btn-group-${variant}`, `btn-group-${size}`, className)}
  role="group"
  {...rest}
>
  {#each items as item}
    <button type="button"
      class="s-btn-group-item"
      class:active={value === item.value}
      onclick={() => handleClick(item)}
      disabled={item.disabled}
    >
      {#if item.icon}
        <span class="btn-group-icon">{item.icon}</span>
      {/if}
      <span>{item.label}</span>
    </button>
  {/each}
</div>
