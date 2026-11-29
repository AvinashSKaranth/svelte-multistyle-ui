<script>
  import "./slider-styles.css";
  import { getMultistyleDefaults  } from "../config.js";
  import { cn } from "../utils/cn.js";

  /** @type {{ style?: string, theme?: string, class?: string, [key: string]: any }} */


  let {
    style: styleProp,
    theme: themeProp,
    value = $bindable(0),
    min = 0,
    max = 100,
    step = 1,
    disabled = false,
    label = "",
    class: className = "",
    ...rest
  } = $props();

  const _cfg = getMultistyleDefaults();


  const style = $derived(styleProp ?? _cfg.style);
  const theme = $derived(themeProp ?? _cfg.theme);

  const styleClass = $derived(`s-slider-${style}`);
  const themeClass = $derived(`theme-${theme}`);
  const uid = $props.id();
  const inputId = `slider-${uid}`;
  const percent = $derived(max === min ? 0 : ((value - min) / (max - min)) * 100);
</script>

<div
  class={cn("s-slider-wrapper", styleClass, themeClass, className)}
  class:disabled
  {...rest}
>
  {#if label}
    <label class="s-slider-label" for={inputId}>{label}: {value}</label>
  {/if}
  <div class="s-slider-track-wrapper">
    <input
      id={inputId}
      type="range"
      class="s-slider"
      bind:value
      {min}
      {max}
      {step}
      {disabled}
      style="--percent: {percent}%"
    />
  </div>
</div>