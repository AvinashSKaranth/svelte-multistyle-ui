<script>
  import "./textarea-styles.css";
  import { getMultistyleDefaults  } from "../config.js";
  import { cn } from "../utils/cn.js";

  /** @type {{ style?: string, theme?: string, class?: string, [key: string]: any }} */


  let {
    style: styleProp,
    theme: themeProp,
    value = $bindable(""),
    placeholder = "",
    label = "",
    rows = 4,
    maxlength = undefined,
    disabled = false,
    readonly = false,
    required = false,
    id = "",
    autoresize = false,
    helperText = "",
    error = "",
    oninput: oninputProp,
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
  let charCount = $derived(value ? value.length : 0);

  const styleClass = $derived(`s-textarea-${style}`);
  const themeClass = $derived(`theme-${theme}`);
  const uid = $props.id();
  const internalId = `textarea-${uid}`;
  const feedbackId = `textarea-${uid}-desc`;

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

  function handleInput(e) {
    value = e.target.value;
    if (autoresize) {
      e.target.style.height = "auto";
      e.target.style.height = e.target.scrollHeight + "px";
    }
    oninputProp?.(e);
  }
</script>

<div
  class={cn("s-textarea-wrapper", styleClass, themeClass, className)}
  class:disabled
  class:focused
  class:has-value={hasValue}
  class:floated
  class:above-label={useAboveLabel}
>
  {#if useAboveLabel}
    <label class="s-textarea-label-above" for={id || internalId}>{displayLabel}</label>
  {/if}
  {#if useFloatingLabel}
    <label class="s-textarea-floating-label" for={id || internalId}
      >{displayLabel}</label
    >
  {/if}
  <textarea
    bind:value
    placeholder={useFloatingLabel || (useAboveLabel && !label)
      ? ""
      : placeholder}
    {disabled}
    {readonly}
    {required}
    {rows}
    {maxlength}
    aria-invalid={error ? true : undefined}
    aria-describedby={[ariaDescribedBy, error || helperText ? feedbackId : null].filter(Boolean).join(" ") || undefined}
    id={id || internalId}
    oninput={handleInput}
    onfocus={() => (focused = true)}
    onblur={() => (focused = false)}
    {...rest}
  ></textarea>
  {#if maxlength}
    <span class="s-textarea-counter">{charCount}/{maxlength}</span>
  {/if}
  {#if error}
    <span id={feedbackId} class="s-field-error" style="display:block;font-size:12px;color:var(--t-error,#ef4444);margin-top:4px;">{error}</span>
  {:else if helperText}
    <span id={feedbackId} class="s-field-helper" style="display:block;font-size:12px;color:var(--t-text-hint);margin-top:4px;">{helperText}</span>
  {/if}
</div>
