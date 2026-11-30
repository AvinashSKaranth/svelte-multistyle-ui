<script>
  import "./input-styles.css";
  import "./liquid-glass-field.css";
  import { getMultistyleDefaults, iconClass  } from "../config.js";
  import { cn } from "../utils/cn.js";

  /** @type {{ style?: string, theme?: string, class?: string, [key: string]: any }} */


  let {
    style: styleProp,
    theme: themeProp,
    type = "text",
    value = $bindable(""),
    placeholder = "",
    label = "",
    disabled = false,
    iconStart = undefined,
    iconEnd = undefined,
    readonly = false,
    required = false,
    name = "",
    id = "",
    min = undefined,
    max = undefined,
    minlength = undefined,
    maxlength = undefined,
    step = undefined,
    pattern = undefined,
    autocomplete = undefined,
    autofocus = false,
    multiple = false,
    accept = undefined,
    list = undefined,
    size = undefined,
    tabindex = undefined,
    title = undefined,
    form = undefined,
    inputmode = undefined,
    spellcheck = undefined,
    helperText = "",
    error = "",
    "aria-describedby": ariaDescribedBy,
    class: className = "",
    ...rest
  } = $props();

  const _cfg = getMultistyleDefaults();


  const style = $derived(styleProp ?? _cfg.style);
  const theme = $derived(themeProp ?? _cfg.theme);

  let focused = $state(false);
  let hasValue = $derived(
    value !== "" && value !== null && value !== undefined,
  );
  let floated = $derived(focused || hasValue);

  const hasIconStart = $derived(!!iconStart);
  const hasIconEnd = $derived(!!iconEnd);

  const styleClass = $derived(`s-input-${style}`);
  const themeClass = $derived(`theme-${theme}`);
  const uid = $props.id();
  const internalId = $derived(id || `input-${uid}`);
  const feedbackId = `input-${uid}-desc`;

  // Floating label (animates inside the field) — Material / Material 3 only.
  // Every other style renders a static label above the field.
  const floatingLabelStyles = ["material", "material3"];
  const useFloatingLabel = $derived(
    floatingLabelStyles.includes(style) && (label || placeholder),
  );
  const useAboveLabel = $derived(
    !floatingLabelStyles.includes(style) && (label || placeholder),
  );
  const displayLabel = $derived(label || placeholder);
</script>

<div
  class={cn("s-input-wrapper", styleClass, themeClass, className)}
  class:disabled
  class:focused
  class:has-value={hasValue}
  class:floated
  class:has-icon-start={hasIconStart}
  class:has-icon-end={hasIconEnd}
  class:above-label={useAboveLabel}
>
  {#if useAboveLabel}
    <label class="s-input-label-above" for={internalId}>{displayLabel}</label>
  {/if}
  {#if useFloatingLabel}
    <label class="s-input-floating-label" for={internalId}>{displayLabel}</label
    >
  {/if}
  <div class="s-input-field">
    {#if iconStart}
      <span class="s-input-icon s-input-icon-start {iconClass}">{iconStart}</span>
    {/if}
    <!-- svelte-ignore a11y_autofocus -->
    <input
      {type}
      bind:value
      placeholder={useFloatingLabel || (useAboveLabel && !label)
        ? ""
        : placeholder}
      {disabled}
      {readonly}
      {required}
      {name}
      aria-invalid={error ? true : undefined}
      aria-describedby={[ariaDescribedBy, error || helperText ? feedbackId : null].filter(Boolean).join(" ") || undefined}
      id={internalId}
      {min}
      {max}
      {minlength}
      {maxlength}
      {step}
      {pattern}
      {autocomplete}
      {autofocus}
      {multiple}
      {accept}
      {list}
      {size}
      {tabindex}
      {title}
      {form}
      {inputmode}
      {spellcheck}
      onfocus={() => (focused = true)}
      onblur={() => (focused = false)}
      {...rest}
    />
    {#if iconEnd}
      <span class="s-input-icon s-input-icon-end {iconClass}">{iconEnd}</span>
    {/if}
  </div>
  {#if error}
    <span id={feedbackId} class="s-field-error" style="display:block;font-size:12px;color:var(--t-error,#ef4444);margin-top:4px;">{error}</span>
  {:else if helperText}
    <span id={feedbackId} class="s-field-helper" style="display:block;font-size:12px;color:var(--t-text-hint);margin-top:4px;">{helperText}</span>
  {/if}
</div>
