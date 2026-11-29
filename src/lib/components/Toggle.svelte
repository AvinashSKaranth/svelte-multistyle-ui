<script>
  import "./toggle-styles.css";
  import { getMultistyleDefaults  } from "../config.js";
  import { cn } from "../utils/cn.js";

  /** @type {{ style?: string, theme?: string, class?: string, [key: string]: any }} */


  let {
    style: styleProp,
    theme: themeProp,
    checked = $bindable(false),
    label = "",
    disabled = false,
    size = "md",
    class: className = "",
    ...rest
  } = $props();

  const _cfg = getMultistyleDefaults();


  const style = $derived(styleProp ?? _cfg.style);
  const theme = $derived(themeProp ?? _cfg.theme);

  const styleClass = $derived(`s-toggle-${style}`);
  const themeClass = $derived(`theme-${theme}`);
  const sizeClass = $derived(`toggle-${size}`);
  const uid = $props.id();
  const internalId = `toggle-${uid}`;
</script>

<label
  class={cn("s-toggle", styleClass, themeClass, sizeClass, className)}
  class:disabled
  class:checked
  for={internalId}
>
  <input
    type="checkbox"
    bind:checked
    {disabled}
    id={internalId}
    role="switch"
    aria-checked={checked}
    {...rest}
  />
  <span class="s-toggle-track">
    <span class="s-toggle-thumb"></span>
  </span>
  {#if label}
    <span class="s-toggle-label">{label}</span>
  {/if}
</label>