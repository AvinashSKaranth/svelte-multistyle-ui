<script>
  import "./filterbar-styles.css";
  import { getMultistyleDefaults  } from "../config.js";
  import { cn } from "../utils/cn.js";
  import {
    getOperatorsForType,
    isUnaryOperator,
    filterItems
  } from "../utils/filter.js";
  import { normalizeDiscovery } from "../utils/dbmr.js";

  /** @type {{ style?: string, theme?: string, class?: string, [key: string]: any }} */


  let {
    style: styleProp,
    theme: themeProp,
    fields = [],
    discovery = null,
    filters = $bindable([]),
    conjunction = $bindable("and"),
    search = $bindable(""),
    searchPlaceholder = "Search by name...",
    showSearch = true,
    views = $bindable([]),
    activeView = $bindable(null),
    enableSavedViews = true,
    allowAddView = true,
    data = null,
    filteredData = $bindable(null),
    debounceMs = 300,
    onsearch,
    onfilter,
    onfiltersearch = null,
    onsaveview,
    ondeleteview,
    actions: actionsSnippet,
    class: className = "",
    ...rest
  } = $props();

  const _cfg = getMultistyleDefaults();


  const style = $derived(styleProp ?? _cfg.style);
  const theme = $derived(themeProp ?? _cfg.theme);
  const styleClass = $derived(`s-filter-bar-${style}`);
  const themeClass = $derived(`theme-${theme}`);

  // Popover state
  let addMenuOpen = $state(false);
  let editingFilterId = $state(null);
  let saveViewOpen = $state(false);
  let newViewName = $state("");

  // Search Debouncing
  let searchDraft = $state(search);
  let searchDebounceTimer = null;

  $effect(() => {
    if (search !== searchDraft && !searchDebounceTimer) {
      searchDraft = search;
    }
  });

  function handleSearchInput(e) {
    searchDraft = e.target.value;
    if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => {
      search = searchDraft;
      searchDebounceTimer = null;
      onsearch?.(search);
      notifyChange();
    }, debounceMs);
  }

  function handleClearSearch() {
    if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
    searchDebounceTimer = null;
    searchDraft = "";
    search = "";
    onsearch?.("");
    notifyChange();
  }

  let addMenuEl = $state(null);
  let addBtnEl = $state(null);
  let popoverEl = $state(null);
  let saveViewEl = $state(null);
  let saveViewBtnEl = $state(null);

  // Normalize & merge fields + optional discovery metadata (dbmr or custom)
  const effectiveFields = $derived.by(() => {
    const discovered = normalizeDiscovery(discovery);
    if (!fields || fields.length === 0) return discovered;
    if (discovered.length === 0) return fields;

    const discMap = new Map(discovered.map((d) => [d.key, d]));
    const merged = fields.map((f) => {
      const d = discMap.get(f.key);
      return d ? { ...d, ...f, options: f.options ?? d.options, mode: f.mode ?? d.mode } : f;
    });
    const existingKeys = new Set(fields.map((f) => f.key));
    for (const d of discovered) {
      if (!existingKeys.has(d.key)) merged.push(d);
    }
    return merged;
  });

  // Field map lookup
  const fieldMap = $derived(new Map(effectiveFields.map((f) => [f.key, f])));

  // Remote searchable option state (for DISCOVER mode: "searchable" or custom async options)
  let remoteOptionsByRule = $state({});
  let remoteLoadingByRule = $state({});
  let remoteSearchTimers = {};
  let remoteSearchTokens = {};

  function isFieldSearchable(field) {
    return Boolean(
      field &&
      (field.mode === "searchable" || field.searchable === true || typeof field.onsearch === "function")
    );
  }

  function handleRemoteOptionSearch(rule, field, rawQuery) {
    const loader = field?.onsearch || onfiltersearch;
    if (!loader || !isFieldSearchable(field)) return;

    const minChars = field?.minSearchChars ?? 3;
    const query = String(rawQuery ?? "").trim();
    const token = (remoteSearchTokens[rule.id] || 0) + 1;
    remoteSearchTokens[rule.id] = token;

    if (remoteSearchTimers[rule.id]) {
      clearTimeout(remoteSearchTimers[rule.id]);
    }

    if (query.length < minChars) {
      remoteOptionsByRule = { ...remoteOptionsByRule, [rule.id]: [] };
      remoteLoadingByRule = { ...remoteLoadingByRule, [rule.id]: false };
      return;
    }

    remoteLoadingByRule = { ...remoteLoadingByRule, [rule.id]: true };
    remoteSearchTimers[rule.id] = setTimeout(async () => {
      try {
        const results = await loader(field.key, query, field);
        if (remoteSearchTokens[rule.id] !== token) return;
        remoteOptionsByRule = {
          ...remoteOptionsByRule,
          [rule.id]: Array.isArray(results) ? results : []
        };
      } catch {
        if (remoteSearchTokens[rule.id] !== token) return;
        remoteOptionsByRule = { ...remoteOptionsByRule, [rule.id]: [] };
      } finally {
        if (remoteSearchTokens[rule.id] === token) {
          remoteLoadingByRule = { ...remoteLoadingByRule, [rule.id]: false };
        }
      }
    }, Math.min(debounceMs, 250));
  }

  // Generate unique id for filter rules
  function uid() {
    return "f_" + Math.random().toString(36).slice(2, 9);
  }

  // Add new filter
  function addFilterForField(fieldKey) {
    const field = fieldMap.get(fieldKey);
    if (!field) return;

    const type = field.type || "text";
    const ops = getOperatorsForType(type);
    const defaultOp = ops[0]?.key || "contains";
    let defaultVal = "";

    if (type === "select" && field.options && field.options.length > 0) {
      const first = field.options[0];
      defaultVal = typeof first === "object" ? first.value : first;
    } else if (type === "number") {
      defaultVal = 0;
    } else if (type === "boolean") {
      defaultVal = true;
    }

    const newFilter = {
      id: uid(),
      field: fieldKey,
      operator: defaultOp,
      value: defaultVal
    };

    filters = [...filters, newFilter];
    addMenuOpen = false;
    // Automatically open editor for the new filter
    editingFilterId = newFilter.id;
    notifyChange();
  }

  // Remove filter
  function removeFilter(filterKey, e) {
    if (e) e.stopPropagation();
    filters = filters.filter((f, i) => (f.id ?? i) !== filterKey);
    if (editingFilterId === filterKey) {
      editingFilterId = null;
    }
    notifyChange();
  }

  // Clear all filters and search
  function clearAll() {
    if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
    searchDebounceTimer = null;
    searchDraft = "";
    filters = [];
    search = "";
    activeView = null;
    editingFilterId = null;
    onsearch?.("");
    notifyChange();
  }

  // Switch saved view
  function selectView(view) {
    activeView = view.id;
    filters = (view.filters || []).map((f) => ({ ...f, id: f.id || uid() }));
    conjunction = view.conjunction || "and";
    if (view.search !== undefined) {
      search = view.search;
    }
    editingFilterId = null;
    notifyChange();
  }

  // Save current filter setup as a new view
  function handleSaveView() {
    if (!newViewName.trim()) return;
    const newView = {
      id: "view_" + Math.random().toString(36).slice(2, 9),
      label: newViewName.trim(),
      filters: filters.map((f) => ({ ...f })),
      conjunction,
      search,
      custom: true
    };
    views = [...views, newView];
    activeView = newView.id;
    newViewName = "";
    saveViewOpen = false;
    onsaveview?.(newView);
    notifyChange();
  }

  // Delete custom view
  function handleDeleteView(viewId, e) {
    e.stopPropagation();
    views = views.filter((v) => v.id !== viewId);
    if (activeView === viewId) {
      activeView = null;
    }
    ondeleteview?.(viewId);
    notifyChange();
  }

  let lastNotifiedSignature = "";

  function notifyChange() {
    const signature = JSON.stringify({ filters, conjunction, search, activeView });
    if (signature === lastNotifiedSignature) return;
    lastNotifiedSignature = signature;
    onfilter?.({
      filters,
      conjunction,
      search,
      activeView
    });
  }

  // Reactively compute filteredData if data is passed
  $effect(() => {
    if (data !== null && Array.isArray(data)) {
      filteredData = filterItems(data, {
        filters,
        conjunction,
        search,
        fields: effectiveFields
      });
    }
  });

  // Watch for search/conjunction/filter rule changes (skip initial mount)
  let _mounted = false;
  $effect(() => {
    const _s = search;
    const _c = conjunction;
    const _a = activeView;
    if (!_mounted) {
      _mounted = true;
      lastNotifiedSignature = JSON.stringify({ filters, conjunction, search, activeView });
      return;
    }
    notifyChange();
  });

  // Click-outside listener
  $effect(() => {
    if (!addMenuOpen && !editingFilterId && !saveViewOpen) return;

    const handler = (e) => {
      // Add menu
      if (
        addMenuOpen &&
        addMenuEl &&
        !addMenuEl.contains(e.target) &&
        addBtnEl &&
        !addBtnEl.contains(e.target)
      ) {
        addMenuOpen = false;
      }

      // Filter editor popover
      if (editingFilterId && popoverEl && !popoverEl.contains(e.target)) {
        // Check if clicked another chip
        const chipEl = e.target.closest(".s-filter-chip");
        if (!chipEl) {
          editingFilterId = null;
          notifyChange();
        }
      }

      // Save view popover
      if (
        saveViewOpen &&
        saveViewEl &&
        !saveViewEl.contains(e.target) &&
        saveViewBtnEl &&
        !saveViewBtnEl.contains(e.target)
      ) {
        saveViewOpen = false;
      }
    };

    const keyHandler = (e) => {
      if (e.key === "Escape") {
        addMenuOpen = false;
        editingFilterId = null;
        saveViewOpen = false;
      }
    };

    document.addEventListener("pointerdown", handler);
    document.addEventListener("keydown", keyHandler);
    return () => {
      document.removeEventListener("pointerdown", handler);
      document.removeEventListener("keydown", keyHandler);
    };
  });

  function getFieldLabel(key) {
    const f = fieldMap.get(key);
    return f ? f.label || f.key : key;
  }

  function getOperatorLabel(fieldKey, opKey) {
    const f = fieldMap.get(fieldKey);
    const type = f?.type || "text";
    const ops = getOperatorsForType(type);
    const op = ops.find((o) => o.key === opKey);
    return op ? op.label : opKey;
  }

  function getFilterDisplayValue(rule) {
    const f = fieldMap.get(rule.field);
    const type = f?.type || "text";
    if (isUnaryOperator(rule.operator, type)) {
      return "";
    }
    if (rule.value === null || rule.value === undefined || rule.value === "") {
      return "(empty)";
    }
    if (Array.isArray(rule.value)) {
      if (rule.value.length === 0) return "(empty)";
      return rule.value.join(", ");
    }
    if (type === "select" && f?.options) {
      const match = f.options.find((o) =>
        typeof o === "object" ? o.value === rule.value : o === rule.value
      );
      if (match && typeof match === "object") return match.label || match.value;
    }
    return String(rule.value);
  }
</script>

<div
  class={cn("s-filter-bar", styleClass, themeClass, className)}
  {...rest}
>
  <!-- SAVED VIEWS BAR -->
  {#if enableSavedViews && views && views.length > 0}
    <div class="s-filter-views">
      {#each views as view}
        <div
          class="s-filter-view-tab"
          class:active={activeView === view.id}
          role="button"
          tabindex="0"
          onclick={() => selectView(view)}
          onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') selectView(view); }}
        >
          <span>{view.label}</span>
          {#if view.custom}
            <button
              type="button"
              class="s-filter-view-delete"
              onclick={(e) => handleDeleteView(view.id, e)}
              title="Delete view"
              aria-label="Delete view"
            >&times;</button>
          {/if}
        </div>
      {/each}

      {#if allowAddView && (filters.length > 0 || search)}
        <div style="position: relative; display: inline-block;">
          <button
            type="button"
            bind:this={saveViewBtnEl}
            class="s-filter-save-view-btn"
            onclick={() => (saveViewOpen = !saveViewOpen)}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path>
              <polyline points="17 21 17 13 7 13 7 21"></polyline>
              <polyline points="7 3 7 8 15 8"></polyline>
            </svg>
            Save as view
          </button>

          {#if saveViewOpen}
            <div
              bind:this={saveViewEl}
              class="s-filter-save-view-popover"
            >
              <span class="s-filter-editor-label">View name</span>
              <input
                type="text"
                class="s-filter-editor-input"
                placeholder="e.g. Active Flows"
                bind:value={newViewName}
                onkeydown={(e) => { if (e.key === 'Enter') handleSaveView(); }}
              />
              <div style="display: flex; gap: 6px; justify-content: flex-end;">
                <button
                  type="button"
                  class="s-filter-editor-del-btn"
                  onclick={() => (saveViewOpen = false)}
                >Cancel</button>
                <button
                  type="button"
                  class="s-filter-editor-done-btn"
                  onclick={handleSaveView}
                >Save</button>
              </div>
            </div>
          {/if}
        </div>
      {/if}
    </div>
  {/if}

  <!-- MAIN FILTER CONTROLS -->
  <div class="s-filter-main">
    <!-- Quick Search -->
    {#if showSearch}
      <div class="s-filter-search">
        <span class="s-filter-search-icon">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
        </span>
        <input
          type="text"
          class="s-filter-search-input"
          placeholder={searchPlaceholder}
          value={searchDraft}
          oninput={handleSearchInput}
          aria-label={searchPlaceholder}
        />
        {#if searchDraft}
          <button
            type="button"
            class="s-filter-search-clear"
            onclick={handleClearSearch}
            aria-label="Clear search"
          >&times;</button>
        {/if}
      </div>
    {/if}

    <!-- Add filter button -->
    {#if effectiveFields && effectiveFields.length > 0}
      <div class="s-filter-add-wrapper">
        <button
          type="button"
          bind:this={addBtnEl}
          class="s-filter-add-btn"
          class:active={addMenuOpen}
          onclick={() => (addMenuOpen = !addMenuOpen)}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"></line>
            <line x1="5" y1="12" x2="19" y2="12"></line>
          </svg>
          <span>Add filter</span>
        </button>

        {#if addMenuOpen}
          <div
            bind:this={addMenuEl}
            class="s-filter-dropdown-menu"
          >
            <div class="s-filter-menu-header">Filter by</div>
            {#each effectiveFields as field}
              <button
                type="button"
                class="s-filter-field-option"
                onclick={() => addFilterForField(field.key)}
              >
                <span>{field.label || field.key}</span>
                <span class="s-filter-field-type">{field.type || 'text'}</span>
              </button>
            {/each}
          </div>
        {/if}
      </div>
    {/if}

    <!-- Clear all button -->
    {#if filters.length > 0 || search}
      <button
        type="button"
        class="s-filter-clear-btn"
        onclick={clearAll}
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="3 6 5 6 21 6"></polyline>
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
        </svg>
        <span>Clear filters</span>
        {#if filters.length > 0}
          <span class="s-filter-count-badge">{filters.length}</span>
        {/if}
      </button>
    {/if}

    <!-- Trailing Toolbar Actions (Add, Export, Import) in the same line -->
    {#if actionsSnippet}
      <div class="s-filter-toolbar-actions">
        {@render actionsSnippet()}
      </div>
    {/if}
  </div>

  <!-- ACTIVE FILTER CHIPS -->
  {#if filters.length > 0}
    <div class="s-filter-chips">
      {#each filters as rule, idx (rule.id ?? idx)}
        {@const ruleKey = rule.id ?? idx}
        {@const field = fieldMap.get(rule.field)}
        {@const type = field?.type || "text"}
        {@const isUnary = isUnaryOperator(rule.operator, type)}
        {@const isEditing = editingFilterId === ruleKey}

        <div class="s-filter-chip-wrapper">
          <div
            class="s-filter-chip"
            class:active={isEditing}
            role="button"
            tabindex="0"
            onclick={() => (editingFilterId = isEditing ? null : ruleKey)}
            onkeydown={(e) => { if (e.key === 'Enter') editingFilterId = isEditing ? null : ruleKey; }}
          >
            <span class="s-filter-chip-field">{getFieldLabel(rule.field)}</span>
            <span class="s-filter-chip-operator">{getOperatorLabel(rule.field, rule.operator)}</span>
            {#if !isUnary}
              <span class="s-filter-chip-value">{getFilterDisplayValue(rule)}</span>
            {/if}
            <button
              type="button"
              class="s-filter-chip-remove"
              onclick={(e) => removeFilter(ruleKey, e)}
              aria-label="Remove filter"
            >&times;</button>
          </div>

          <!-- Chip Popover Editor -->
          {#if isEditing}
            <div
              bind:this={popoverEl}
              class="s-filter-editor-popover"
            >
              <!-- Field Selector -->
              <div class="s-filter-editor-row">
                <span class="s-filter-editor-label">Field</span>
                <select
                  class="s-filter-editor-select"
                  bind:value={rule.field}
                  onchange={() => {
                    const newField = fieldMap.get(rule.field);
                    const newType = newField?.type || "text";
                    rule.operator = getOperatorsForType(newType)[0]?.key || "contains";
                    if (newType === "select" && newField?.options?.[0]) {
                      const first = newField.options[0];
                      rule.value = typeof first === "object" ? first.value : first;
                    } else if (newType === "number") {
                      rule.value = 0;
                    } else if (newType === "boolean") {
                      rule.value = true;
                    } else {
                      rule.value = "";
                    }
                  }}
                >
                  {#each effectiveFields as f}
                    <option value={f.key}>{f.label || f.key}</option>
                  {/each}
                </select>
              </div>

              <!-- Operator Selector -->
              <div class="s-filter-editor-row">
                <span class="s-filter-editor-label">Condition</span>
                <select
                  class="s-filter-editor-select"
                  bind:value={rule.operator}
                  onchange={() => {
                    const isMultiOp = ["in", "not_in", "any", "all"].includes(rule.operator);
                    if (isMultiOp && !Array.isArray(rule.value)) {
                      rule.value = rule.value ? [rule.value] : [];
                    } else if (!isMultiOp && Array.isArray(rule.value)) {
                      rule.value = rule.value[0] ?? "";
                    }
                  }}
                >
                  {#each getOperatorsForType(type) as op}
                    <option value={op.key}>{op.label}</option>
                  {/each}
                </select>
              </div>

              <!-- Value Input (hidden if operator is unary) -->
              {#if !isUnaryOperator(rule.operator, type)}
                <div class="s-filter-editor-row">
                  <span class="s-filter-editor-label">Value</span>

                  {#if type === "select" && field?.options && ["in", "not_in", "any", "all"].includes(rule.operator)}
                    <div class="s-filter-suggestions" style="max-height: 140px;">
                      {#each field.options as opt}
                        {@const val = typeof opt === "object" ? opt.value : opt}
                        {@const lbl = typeof opt === "object" ? opt.label || opt.value : opt}
                        {@const arr = Array.isArray(rule.value) ? rule.value : (rule.value ? [rule.value] : [])}
                        {@const checked = arr.includes(val)}
                        <label class="s-filter-suggestion-item" style="display: flex; align-items: center; gap: 8px;">
                          <input
                            type="checkbox"
                            {checked}
                            onchange={(e) => {
                              const next = e.target.checked
                                ? [...arr, val]
                                : arr.filter((v) => v !== val);
                              rule.value = next;
                            }}
                          />
                          <span>{lbl}</span>
                        </label>
                      {/each}
                    </div>
                  {:else if type === "select" && field?.options}
                    <select
                      class="s-filter-editor-select"
                      bind:value={rule.value}
                    >
                      {#each field.options as opt}
                        {@const val = typeof opt === "object" ? opt.value : opt}
                        {@const lbl = typeof opt === "object" ? opt.label || opt.value : opt}
                        <option value={val}>{lbl}</option>
                      {/each}
                    </select>
                  {:else if type === "number"}
                    <input
                      type="number"
                      class="s-filter-editor-input"
                      bind:value={rule.value}
                    />
                  {:else if type === "date"}
                    <input
                      type="date"
                      class="s-filter-editor-input"
                      bind:value={rule.value}
                    />
                  {:else if isFieldSearchable(field) && (field?.onsearch || onfiltersearch)}
                    {@const minChars = field?.minSearchChars ?? 3}
                    {@const queryLen = String(rule.value ?? "").trim().length}
                    {@const suggestions = remoteOptionsByRule[rule.id] || []}
                    {@const isSearching = remoteLoadingByRule[rule.id]}
                    <input
                      type="text"
                      class="s-filter-editor-input"
                      placeholder={`Search (${minChars}+ chars)...`}
                      bind:value={rule.value}
                      oninput={(e) => handleRemoteOptionSearch(rule, field, e.target.value)}
                    />
                    {#if queryLen < minChars}
                      <span class="s-filter-search-hint">Type at least {minChars} characters to search</span>
                    {:else if isSearching}
                      <span class="s-filter-search-hint">Searching...</span>
                    {:else if suggestions.length > 0}
                      <div class="s-filter-suggestions">
                        {#each suggestions as opt}
                          {@const val = typeof opt === "object" ? opt.value : opt}
                          {@const lbl = typeof opt === "object" ? opt.label || opt.value : opt}
                          <button
                            type="button"
                            class="s-filter-suggestion-item"
                            onclick={() => {
                              rule.value = val;
                              remoteOptionsByRule = { ...remoteOptionsByRule, [rule.id]: [] };
                            }}
                          >{lbl}</button>
                        {/each}
                      </div>
                    {/if}
                  {:else}
                    <input
                      type="text"
                      class="s-filter-editor-input"
                      placeholder="Enter value..."
                      bind:value={rule.value}
                    />
                  {/if}
                </div>
              {/if}

              <!-- Popover footer -->
              <div class="s-filter-editor-footer">
                <button
                  type="button"
                  class="s-filter-editor-del-btn"
                  onclick={(e) => removeFilter(ruleKey, e)}
                >Remove filter</button>
                <button
                  type="button"
                  class="s-filter-editor-done-btn"
                  onclick={() => { editingFilterId = null; notifyChange(); }}
                >Apply</button>
              </div>
            </div>
          {/if}
        </div>
      {/each}
    </div>
  {/if}
</div>
