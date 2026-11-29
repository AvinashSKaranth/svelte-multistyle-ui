<script>
  import "./checkbox-styles.css";
  import { getMultistyleDefaults  } from "../config.js";
  import { cn } from "../utils/cn.js";

  /** @type {{ style?: string, theme?: string, class?: string, [key: string]: any }} */


  let {
    style: styleProp,
    theme: themeProp,
    checked = $bindable(false),
    label = "",
    disabled = false,
    indeterminate = false,
    class: className = "",
    ...rest
  } = $props();

  const _cfg = getMultistyleDefaults();


  const style = $derived(styleProp ?? _cfg.style);
  const theme = $derived(themeProp ?? _cfg.theme);

  const styleClass = $derived(`s-checkbox-${style}`);
  const themeClass = $derived(`theme-${theme}`);
  const uid = $props.id();
  const internalId = `checkbox-${uid}`;
</script>

<label
  class={cn("s-checkbox", styleClass, themeClass, className)}
  class:disabled
  class:checked
  class:indeterminate
  for={internalId}
>
  <input
    type="checkbox"
    bind:checked
    {disabled}
    id={internalId}
    bind:indeterminate
    {...rest}
  />
  <span class="s-checkbox-box">
    {#if indeterminate}
      <svg class="s-checkbox-icon" viewBox="0 0 16 16" fill="none">
        <path
          d="M4 8h8"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
        />
      </svg>
    {:else if checked}
      <svg class="s-checkbox-icon" viewBox="0 0 16 16" fill="none">
        <path
          d="M3.5 8.5L6.5 11.5L12.5 4.5"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    {/if}
  </span>
  {#if label}
    <span class="s-checkbox-label">{label}</span>
  {/if}
</label>