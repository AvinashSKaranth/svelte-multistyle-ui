<script>
  import "./select-styles.css";
  import { portal } from "../actions/portal.js";
  import { getMultistyleDefaults  } from "../config.js";
  import { cn } from "../utils/cn.js";

  /** @type {{ style?: string, theme?: string, class?: string, [key: string]: any }} */


  let {
    style: styleProp,
    theme: themeProp,
    value = $bindable(""),
    selected = $bindable([]),
    options = [],
    placeholder = "Select...",
    label = "",
    disabled = false,
    multiple = false,
    search = false,
    searchable = false,
    searchPlaceholder = "Search...",
    class: className = "",
    ...rest
  } = $props();

  const _cfg = getMultistyleDefaults();


  const style = $derived(styleProp ?? _cfg.style);
  const theme = $derived(themeProp ?? _cfg.theme);

  const isMultiple = $derived(multiple === true || multiple === "true" || multiple === "");
  const isSearchable = $derived(
    search === true || search === "true" || search === "" ||
    searchable === true || searchable === "true" || searchable === ""
  );

  const uid = $props.id();
  const listId = `select-${uid}-list`;

  let open = $state(false);
  let focused = $state(false);
  let searchQuery = $state("");
  let highlightedIndex = $state(-1);
  let wrapperEl;
  let dropdownEl = $state();
  let searchInputEl = $state();

  // Normalize options to support both string[] and { value, label }[]
  const normalizedOptions = $derived(
    options.map((opt) =>
      typeof opt === "object" && opt !== null
        ? { value: opt.value ?? opt.label, label: String(opt.label ?? opt.value) }
        : { value: opt, label: String(opt) }
    )
  );

  // Filtered options based on text search
  const filteredOptions = $derived(
    isSearchable && searchQuery.trim() !== ""
      ? normalizedOptions.filter((opt) =>
          opt.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
          String(opt.value).toLowerCase().includes(searchQuery.toLowerCase())
        )
      : normalizedOptions
  );

  // Active selections list for multi-select
  let selectedList = $derived.by(() => {
    if (Array.isArray(value)) return value;
    if (Array.isArray(selected)) return selected;
    return [];
  });

  let hasValue = $derived.by(() => {
    if (isMultiple) {
      return selectedList.length > 0;
    }
    return value !== "" && value !== null && value !== undefined;
  });

  let floated = $derived(focused || hasValue);

  const styleClass = $derived(`s-select-${style}`);
  const themeClass = $derived(`theme-${theme}`);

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
  const showInFieldPlaceholder = $derived(
    !(useFloatingLabel || (useAboveLabel && !label)),
  );

  function getLabel(val) {
    const opt = normalizedOptions.find((o) => o.value === val);
    return opt ? opt.label : String(val ?? "");
  }

  function selectSingle(val) {
    if (disabled) return;
    value = val;
    if (Array.isArray(selected)) {
      selected = [val];
    }
    open = false;
    focused = false;
    searchQuery = "";
  }

  function toggleMulti(val) {
    if (disabled) return;
    const list = selectedList;
    let next;
    if (list.includes(val)) {
      next = list.filter((v) => v !== val);
    } else {
      next = [...list, val];
    }
    if (Array.isArray(value) || (!Array.isArray(selected) && isMultiple)) {
      value = next;
    }
    selected = next;
  }

  function removeChip(val) {
    if (disabled) return;
    const next = selectedList.filter((v) => v !== val);
    if (Array.isArray(value) || (!Array.isArray(selected) && isMultiple)) {
      value = next;
    }
    selected = next;
  }

  function handleBlur(e) {
    const related = e.relatedTarget;
    if (related === null) return;
    if (
      wrapperEl && !wrapperEl.contains(related) &&
      !(dropdownEl && dropdownEl.contains(related))
    ) {
      open = false;
      focused = false;
    }
  }

  function moveHighlight(delta) {
    const n = filteredOptions.length;
    if (n === 0) return;
    if (highlightedIndex < 0) highlightedIndex = delta > 0 ? 0 : n - 1;
    else highlightedIndex = (highlightedIndex + delta + n) % n;
  }

  function commitOption(opt) {
    if (!opt) return;
    if (isMultiple) toggleMulti(opt.value);
    else selectSingle(opt.value);
  }

  // Keep the keyboard-highlighted option visible
  $effect(() => {
    if (open && highlightedIndex >= 0) {
      dropdownEl?.querySelector(".s-select-option.highlighted")?.scrollIntoView({ block: "nearest" });
    }
  });

  function handleKeydown(e) {
    if (disabled) return;
    if (e.target !== e.currentTarget && e.target.tagName === "BUTTON") return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) {
        open = true;
        focused = true;
        highlightedIndex = 0;
      } else {
        moveHighlight(1);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (open) moveHighlight(-1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (open && highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
        commitOption(filteredOptions[highlightedIndex]);
      } else {
        open = !open;
        focused = true;
        if (open) highlightedIndex = 0;
      }
    } else if (e.key === "Escape") {
      open = false;
      focused = false;
      highlightedIndex = -1;
    }
  }

  function positionDropdown() {
    if (!wrapperEl || !dropdownEl) return;
    const rect = wrapperEl.getBoundingClientRect();
    const ddHeight = dropdownEl.offsetHeight || 220;
    let top = rect.bottom + 4;
    // Flip above the field if it would overflow the bottom of the viewport.
    if (top + ddHeight > window.innerHeight - 8 && rect.top - ddHeight - 4 > 8) {
      top = rect.top - ddHeight - 4;
    }
    dropdownEl.style.left = `${rect.left}px`;
    dropdownEl.style.top = `${top}px`;
    dropdownEl.style.width = `${rect.width}px`;
  }

  $effect(() => {
    if (disabled) {
      open = false;
      focused = false;
      return;
    }
    if (open) {
      const handler = (e) => {
        if (
          wrapperEl && !wrapperEl.contains(e.target) &&
          !(dropdownEl && dropdownEl.contains(e.target))
        ) {
          open = false;
          focused = false;
        }
      };
      document.addEventListener("pointerdown", handler);
      const reposition = () => positionDropdown();
      window.addEventListener("scroll", reposition, true);
      window.addEventListener("resize", reposition);
      queueMicrotask(reposition);
      return () => {
        document.removeEventListener("pointerdown", handler);
        window.removeEventListener("scroll", reposition, true);
        window.removeEventListener("resize", reposition);
      };
    }
  });

  $effect(() => {
    if (open && isSearchable && searchInputEl) {
      queueMicrotask(() => {
        searchInputEl?.focus();
      });
    }
    if (!open) {
      searchQuery = "";
    }
  });
</script>

<div
  bind:this={wrapperEl}
  class={cn("s-select-wrapper", styleClass, themeClass, className)}
  class:disabled
  class:focused
  class:has-value={hasValue}
  class:floated
  class:open
  class:multiple={isMultiple}
  class:above-label={useAboveLabel}
  tabindex="-1"
  role="group"
  aria-label={displayLabel}
  onfocusin={() => (focused = true)}
  onfocusout={handleBlur}
  {...rest}
>
  {#if useAboveLabel}
    <span class="s-select-label-above">{displayLabel}</span>
  {/if}
  {#if useFloatingLabel}
    <span class="s-select-floating-label">{displayLabel}</span>
  {/if}

  <div
    class="s-select-control"
    role="combobox"
    tabindex={disabled ? -1 : 0}
    aria-disabled={disabled}
    aria-expanded={open}
    aria-haspopup="listbox"
    aria-controls={listId}
    aria-activedescendant={open && highlightedIndex >= 0 ? `${listId}-opt-${highlightedIndex}` : undefined}
    aria-label={displayLabel}
    onclick={() => { if (!disabled) open = !open; }}
    onkeydown={handleKeydown}
  >
    {#if isMultiple}
      {#if hasValue}
        <div class="s-select-chips">
          {#each selectedList as val}
            <span class="s-select-chip">
              <span class="s-select-chip-label">{getLabel(val)}</span>
              {#if !disabled}
                <button
                  type="button"
                  class="s-select-chip-remove"
                  onclick={(e) => {
                    e.stopPropagation();
                    removeChip(val);
                  }}
                  aria-label="Remove {getLabel(val)}">&times;</button>
              {/if}
            </span>
          {/each}
        </div>
      {:else if showInFieldPlaceholder}
        <span class="s-select-placeholder">{placeholder}</span>
      {/if}
    {:else}
      {#if hasValue}
        <span class="s-select-value">{getLabel(value)}</span>
      {:else if showInFieldPlaceholder}
        <span class="s-select-placeholder">{placeholder}</span>
      {/if}
    {/if}

    <span class="s-select-arrow">
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
        <path
          d="M2.5 4.5L6 8L9.5 4.5"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </span>
  </div>

  {#if open}
    <div
      class="s-select-dropdown {styleClass} {themeClass}"
      bind:this={dropdownEl}
      use:portal
    >
      {#if isSearchable}
        <div class="s-select-search-box">
          <span class="s-select-search-icon">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </span>
          <input
            bind:this={searchInputEl}
            type="text"
            class="s-select-search-input"
            placeholder={searchPlaceholder}
            bind:value={searchQuery}
            aria-label={searchPlaceholder}
            aria-controls={listId}
            aria-activedescendant={highlightedIndex >= 0 ? `${listId}-opt-${highlightedIndex}` : undefined}
            oninput={() => (highlightedIndex = 0)}
            onclick={(e) => e.stopPropagation()}
            onkeydown={(e) => {
              e.stopPropagation();
              if (e.key === "Escape") {
                open = false;
                focused = false;
              } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                moveHighlight(e.key === "ArrowDown" ? 1 : -1);
              } else if (e.key === "Enter" && filteredOptions.length > 0) {
                e.preventDefault();
                commitOption(filteredOptions[highlightedIndex] ?? filteredOptions[0]);
              }
            }}
          />
          {#if searchQuery}
            <button
              type="button"
              class="s-select-search-clear"
              onclick={(e) => {
                e.stopPropagation();
                searchQuery = "";
                searchInputEl?.focus();
              }}
              aria-label="Clear search">&times;</button>
          {/if}
        </div>
      {/if}

      <!-- Keyboard is handled on the combobox / search input via aria-activedescendant -->
      <div id={listId} role="listbox" aria-label={displayLabel} aria-multiselectable={isMultiple} style="display:contents">
      {#if filteredOptions.length > 0}
        {#each filteredOptions as opt, i}
          {#if isMultiple}
            {@const isChecked = selectedList.includes(opt.value)}
            <!-- svelte-ignore a11y_click_events_have_key_events -->
            <div
              id="{listId}-opt-{i}"
              class="s-select-option s-select-option-multi"
              class:selected={isChecked}
              class:highlighted={i === highlightedIndex}
              role="option"
              tabindex="-1"
              aria-selected={isChecked}
              onclick={() => toggleMulti(opt.value)}
            >
              <input
                type="checkbox"
                class="s-select-checkbox"
                checked={isChecked}
                tabindex="-1"
                onclick={(e) => e.stopPropagation()}
                onchange={() => toggleMulti(opt.value)}
              />
              <span class="s-select-option-label">{opt.label}</span>
            </div>
          {:else}
            <!-- svelte-ignore a11y_click_events_have_key_events -->
            <div
              id="{listId}-opt-{i}"
              class="s-select-option"
              class:selected={value === opt.value}
              class:highlighted={i === highlightedIndex}
              role="option"
              tabindex="-1"
              aria-selected={value === opt.value}
              onclick={() => selectSingle(opt.value)}
            >
              <span class="s-select-option-label">{opt.label}</span>
              {#if value === opt.value}
                <span class="s-select-check-icon">
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
                    <path d="M13.854 3.646a.5.5 0 0 1 0 .708l-7 7a.5.5 0 0 1-.708 0l-3.5-3.5a.5.5 0 1 1 .708-.708L6.5 10.293l6.646-6.647a.5.5 0 0 1 .708 0z"/>
                  </svg>
                </span>
              {/if}
            </div>
          {/if}
        {/each}
      {:else}
        <div class="s-select-no-options">No options found</div>
      {/if}
      </div>
    </div>
  {/if}
</div>
