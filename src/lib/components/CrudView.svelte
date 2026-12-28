<script>
  import "./crudview-styles.css";
  import FilterBar from "./FilterBar.svelte";
  import Input from "./Input.svelte";
  import InlineEdit from "./InlineEdit.svelte";
  import Textarea from "./Textarea.svelte";
  import TextEditor from "./TextEditor.svelte";
  import FileUpload from "./FileUpload.svelte";
  import Select from "./Select.svelte";
  import Drawer from "./Drawer.svelte";
  import Modal from "./Modal.svelte";
  import { getMultistyleDefaults, iconClass as defaultIconClass } from "../config.js";
  import { cn } from "../utils/cn.js";
  import { singularize } from "../utils/sanitize.js";
  import { filterItems } from "../utils/filter.js";
  import { normalizeDiscovery } from "../utils/dbmr.js";
  import { portal } from "../actions/portal.js";
  import { dialog } from "../actions/dialog.js";
  import { fade, scale } from "svelte/transition";
  import { onMount } from "svelte";

  /** @type {{ style?: string, theme?: string, class?: string, [key: string]: any }} */


  let {
    style: styleProp,
    theme: themeProp,
    title = "Items",
    subtitle = "",
    data = $bindable(null),
    items = $bindable(null),
    columns = [],
    idField = "id",
    primaryKey = "", // Key of the column that triggers View/Edit when clicked
    titleAction = "edit", // "edit" | "view"
    filterFields = [],
    discovery = null,
    filters = $bindable([]),
    search = $bindable(""),
    searchPlaceholder = "Search by name...",
    conjunction = $bindable("and"),
    views = $bindable([]),
    activeView = $bindable(null),
    showHeader = true,
    showCountBadge = true,
    showFilterBar = true,
    showSearch = true,
    enableSavedViews = true,
    allowAddView = true,
    searchKeys = [],
    selectable = true,
    selected = $bindable([]),
    pagination = true,
    perPage = $bindable(10),
    perPageOptions = [5, 10, 25, 50],
    currentPage = $bindable(1),
    totalCount = null,
    sortKey = $bindable(""),
    sortDirection = $bindable("asc"),
    loading = false,
    serverSide = false,
    detailMode = "page", // "page" | "drawer" | "modal"
    drawerPosition = "right",
    modalSize = "medium",
    mode = $bindable("list"), // "list" | "view" | "edit"
    activeItem = $bindable(null),
    // Row Actions (... menu)
    iconClass: iconClassProp = undefined,
    icons = {},
    labels = {},
    actions = null, // Array or (row) => Array of { label, action, onclick, icon, danger, disabled, visible }
    allowCreate = true,
    singularLabel = "",
    hideIdColumns = true,
    createLabel = "+ New Item",
    allowView = true,
    allowEdit = true,
    allowArchive = true,
    allowDelete = true,
    deleteConfirmTitle = "Delete item",
    deleteConfirmMessage = null,
    // Global Toolbar Actions (Add, Export, Import in same line as search/filter)
    allowAdd = true,
    allowExport = true,
    allowImport = true,
    globalActions = null, // Custom icon actions [{ id, icon, title, onclick, primary }]
    onadd,
    onexport,
    onimport,
    // Scaffolding & Hierarchy
    breadcrumbs = $bindable([]), // Array of { label, level, data, href }
    activeTab = $bindable("details"), // "details" | child resource name
    childResource = null, // { name, label, titleField, columns, getItems, route }
    childResources = [], // Array of child resources
    onchildnavigate,
    onbreadcrumb,
    // Debounce
    debounceMs = 300,
    onsearch,
    onfiltersearch = null,
    // Callbacks
    oncreate,
    onview,
    onedit,
    onvalidate = null,
    onsave,
    onreload = null,
    ondelete,
    onarchive,
    onbulkdelete,
    onchange,
    // Snippets
    header: headerSnippet,
    headerActions: headerActionsSnippet,
    filterBar: filtersSnippet,
    bulkActions: bulkActionsSnippet,
    cell: cellSnippet,
    rowActions: rowActionsSnippet,
    empty: emptySnippet,
    viewPage: viewPageSnippet,
    editPage: editPageSnippet,
    deleteModal: deleteModalSnippet,
    class: className = "",
    ...rest
  } = $props();

  const _cfg = getMultistyleDefaults();


  const style = $derived(styleProp ?? _cfg.style);
  const theme = $derived(themeProp ?? _cfg.theme);
  const styleClass = $derived(`s-crud-view-${style}`);
  const themeClass = $derived(`theme-${theme}`);
  const iconClassName = $derived(iconClassProp ?? defaultIconClass);

  const DEFAULT_ICONS = {
    add: "add",
    export: "download",
    import: "upload",
    back: "arrow_back",
    save: "check",
    edit: "edit",
    view: "visibility",
    child: "tab",
    archive: "archive",
    delete: "delete",
    more: "more_vert",
    empty: "search_off",
    warning: "warning",
    details: "description",
    childTab: "menu_book",
    sortAsc: "arrow_upward",
    sortDesc: "arrow_downward",
    prev: "chevron_left",
    next: "chevron_right"
  };
  const resolvedIcons = $derived({ ...DEFAULT_ICONS, ...(icons || {}) });

  const DEFAULT_LABELS = {
    edit: "Edit",
    view: "View Details",
    archive: "Archive",
    delete: "Delete",
    add: "Add New",
    export: "Export",
    import: "Import",
    back: "Back",
    save: "Save Changes",
    saving: "Saving...",
    cancel: "Cancel",
    deleteSelected: "Delete Selected",
    deselectAll: "Deselect all",
    emptyTitle: "No items found",
    emptyDesc: "",
    emptyFilteredDesc: "No results match your active filters or search. Try clearing filters to see more results.",
    loading: "Loading...",
    rows: "Rows:",
    unsavedChanges: "Unsaved changes",
    actions: "Actions",
    previousPage: "Previous page",
    nextPage: "Next page"
  };
  const resolvedLabels = $derived({ ...DEFAULT_LABELS, ...(labels || {}) });

  // Resolve dataset (accepts data or items prop)
  const rawDataset = $derived(data ?? items ?? []);

  // Row Action 3-dots Menu State
  let openMenuIndex = $state(null);

  // Delete modal state
  let deleteModalOpen = $state(false);
  let itemToDelete = $state(null);
  let isBulkDelete = $state(false);

  // Edit form & Dirty State Tracking
  let initialItemSnapshot = $state({});
  let draftItem = $state({});
  let isNewItem = $state(false);
  const crudUid = $props.id();
  const deleteTitleId = `crud-delete-title-${crudUid}`;
  let saving = $state(false);
  let deleting = $state(false);
  let actionError = $state("");
  let fieldErrors = $state({});
  let deleteError = $state("");

  const discoveredFields = $derived(normalizeDiscovery(discovery));

  const singular = $derived(singularLabel || singularize(title));

  // Auto-infer columns if not passed
  const effectiveColumns = $derived(
    columns && columns.length > 0
      ? columns
      : rawDataset && rawDataset.length > 0
        ? Object.keys(rawDataset[0])
            .filter((k) => !k.startsWith("__") && (!hideIdColumns || !k.endsWith("_id")))
            .map((k, i) => ({
              key: k,
              label: k.charAt(0).toUpperCase() + k.slice(1).replace(/([A-Z])/g, " $1"),
              primary: i === 0
            }))
        : discoveredFields.length > 0
          ? discoveredFields.map((f, i) => ({
              key: f.key,
              label: f.label,
              type: f.type === "select" ? "badge" : f.type,
              options: f.options,
              primary: f.primary ?? i === 0
            }))
          : []
  );

  // Auto-resolve primary column for title-click
  const effectivePrimaryKey = $derived(
    primaryKey ||
      effectiveColumns.find((c) => c.primary)?.key ||
      effectiveColumns.find((c) => ["name", "title", "label"].includes(c.key))?.key ||
      effectiveColumns[0]?.key ||
      "name"
  );

  function resolveOptions(col) {
    const opts = col?.options;
    return typeof opts === "function" ? opts() : opts;
  }

  // Auto-infer filter fields if not passed (excludes filterable: false)
  const effectiveFilterFields = $derived.by(() => {
    if (filterFields && filterFields.length > 0) {
      return filterFields.filter((fld) => fld && fld.filterable !== false);
    }
    if (discoveredFields.length > 0 && (!columns || columns.length === 0)) {
      return discoveredFields.filter((fld) => fld && fld.filterable !== false);
    }
    const discMap = new Map(discoveredFields.map((d) => [d.key, d]));
    return effectiveColumns
      .filter((col) => col && col.filterable !== false)
      .map((col) => {
        const disc = discMap.get(col.key);
        return {
          key: col.key,
          label: col.label || disc?.label || col.key,
          type: disc?.type || (col.type === "badge" ? "select" : col.type || "text"),
          options: resolveOptions(col) ?? disc?.options,
          mode: col.mode ?? disc?.mode,
          minSearchChars: col.minSearchChars ?? disc?.minSearchChars,
          onsearch: col.onsearch ?? disc?.onsearch
        };
      });
  });

  const hasFilterableFields = $derived(effectiveFilterFields.length > 0);

  // Scaffolding Tab State
  let activeDetailTab = $state(activeTab || "details");
  $effect(() => {
    if (activeTab && activeTab !== activeDetailTab) {
      activeDetailTab = activeTab;
    }
  });

  const effectiveChildResources = $derived(
    childResources && childResources.length > 0
      ? childResources
      : childResource
        ? [childResource]
        : []
  );

  // Effective Row Actions inside 3-dots Menu (Material icons by default, fully customizable)
  const defaultRowActions = $derived([
    ...(allowEdit ? [{ label: resolvedLabels.edit, action: "edit", icon: resolvedIcons.edit }] : []),
    ...(allowView ? [{ label: resolvedLabels.view, action: "view", icon: resolvedIcons.view }] : []),
    ...(effectiveChildResources.length > 0
      ? effectiveChildResources.map((c) => ({
          label: c.label || c.name,
          action: "child",
          icon: c.icon || resolvedIcons.child,
          child: c
        }))
      : []),
    ...(allowArchive ? [{ label: resolvedLabels.archive, action: "archive", icon: resolvedIcons.archive }] : []),
    ...(allowDelete ? [{ label: resolvedLabels.delete, action: "delete", icon: resolvedIcons.delete, danger: true }] : [])
  ]);

  function getRowActions(row) {
    const list = typeof actions === "function"
      ? actions(row)
      : (actions && actions.length > 0 ? actions : defaultRowActions);
    return (list || []).filter((a) => a && a.visible !== false);
  }

  // Filter items (skipped when serverSide or when there are no filterable columns)
  const filteredDataset = $derived(
    serverSide || !hasFilterableFields
      ? rawDataset
      : filterItems(rawDataset, {
          filters,
          conjunction,
          search,
          searchKeys,
          fields: effectiveFilterFields
        })
  );

  // Sort items
  const sortedDataset = $derived(() => {
    if (serverSide || !sortKey) return filteredDataset;
    const sorted = [...filteredDataset];
    sorted.sort((a, b) => {
      const valA = a[sortKey];
      const valB = b[sortKey];
      if (valA === valB) return 0;
      if (valA === null || valA === undefined) return 1;
      if (valB === null || valB === undefined) return -1;
      let cmp;
      if (typeof valA === "number" && typeof valB === "number") {
        cmp = valA - valB;
      } else {
        cmp = String(valA).localeCompare(String(valB), undefined, { numeric: true });
      }
      return sortDirection === "asc" ? cmp : -cmp;
    });
    return sorted;
  });

  // Total pages & Paginated items
  const hasKnownTotal = $derived(!serverSide || (totalCount !== null && totalCount !== undefined));
  const totalItems = $derived(
    serverSide && totalCount !== null && totalCount !== undefined
      ? totalCount
      : filteredDataset.length
  );
  const totalPages = $derived(Math.max(1, Math.ceil(totalItems / Math.max(1, perPage))));
  const visiblePages = $derived.by(() => {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
    const pages = [1];
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    if (start > 2) pages.push("...");
    for (let p = start; p <= end; p++) pages.push(p);
    if (end < totalPages - 1) pages.push("...");
    pages.push(totalPages);
    return pages;
  });

  $effect(() => {
    if (hasKnownTotal && currentPage > totalPages && totalPages > 0) {
      currentPage = totalPages;
    }
  });

  const paginatedDataset = $derived(() => {
    if (serverSide || !pagination) return sortedDataset();
    const start = (currentPage - 1) * perPage;
    return sortedDataset().slice(start, start + perPage);
  });

  const currentPaginatedList = $derived(paginatedDataset());

  function getRowKey(item) {
    if (item && typeof item === "object" && item[idField] !== undefined && item[idField] !== null) {
      return item[idField];
    }
    return item;
  }

  const selectedKeySet = $derived(new Set(selected.map(getRowKey)));

  function isRowSelected(item) {
    return selectedKeySet.has(getRowKey(item));
  }

  const isAllSelected = $derived(
    currentPaginatedList.length > 0 &&
      currentPaginatedList.every((item) => isRowSelected(item))
  );

  function toggleSelectAll() {
    if (isAllSelected) {
      const pageKeys = new Set(currentPaginatedList.map(getRowKey));
      selected = selected.filter((item) => !pageKeys.has(getRowKey(item)));
    } else {
      const existingKeys = new Set(selected.map(getRowKey));
      const newSelected = [...selected];
      for (const item of currentPaginatedList) {
        const k = getRowKey(item);
        if (!existingKeys.has(k)) {
          existingKeys.add(k);
          newSelected.push(item);
        }
      }
      selected = newSelected;
    }
  }

  function toggleSelectItem(item) {
    const key = getRowKey(item);
    if (isRowSelected(item)) {
      selected = selected.filter((i) => getRowKey(i) !== key);
    } else {
      selected = [...selected, item];
    }
  }

  function clearSelection() {
    selected = [];
  }

  function handleSort(col) {
    if (col.sortable === false) return;
    if (sortKey === col.key) {
      sortDirection = sortDirection === "asc" ? "desc" : "asc";
    } else {
      sortKey = col.key;
      sortDirection = "asc";
    }
    notifyParamsChange();
  }

  // Title Click Handler (Navigates directly to View or Edit, respecting permissions)
  function handleTitleClick(item) {
    if (titleAction === "view") {
      if (allowView) {
        handleView(item);
      } else if (allowEdit) {
        handleEdit(item);
      }
    } else {
      if (allowEdit) {
        handleEdit(item);
      } else if (allowView) {
        handleView(item);
      }
    }
  }

  function handleView(item) {
    activeItem = item;
    openMenuIndex = null;
    mode = "view";
    onview?.(item);
  }

  function handleEdit(item) {
    activeItem = item;
    initialItemSnapshot = JSON.parse(JSON.stringify(item || {}));
    draftItem = JSON.parse(JSON.stringify(item || {}));
    isNewItem = false;
    actionError = "";
    fieldErrors = {};
    conflictState = null;
    openMenuIndex = null;
    mode = "edit";
    onedit?.(item);
  }

  function handleCreate() {
    if (oncreate) {
      oncreate();
      return;
    }
    const emptyObj = {};
    for (const col of effectiveColumns) {
      if (col.hiddenInForm || col.hiddenOnCreate) continue;
      emptyObj[col.key] = "";
    }
    activeItem = emptyObj;
    initialItemSnapshot = JSON.parse(JSON.stringify(emptyObj));
    draftItem = JSON.parse(JSON.stringify(emptyObj));
    isNewItem = true;
    actionError = "";
    fieldErrors = {};
    conflictState = null;
    mode = "edit";
  }

  // Dirty State Detection: Compares draft with initial snapshot
  const isDirty = $derived(() => {
    if (isNewItem) {
      // For a new item, it's dirty if any value is non-empty
      return Object.values(draftItem).some((v) => v !== "" && v !== null && v !== undefined);
    }
    return JSON.stringify(draftItem) !== JSON.stringify(initialItemSnapshot);
  });

  let conflictState = $state(null);
  let reasonModal = $state({ open: false, actionItem: null, row: null, value: "", error: "", submitting: false });

  function upsertRow(list, record, targetItem, wasNew) {
    const key = getRowKey(record);
    const hasKey = key !== record && key !== undefined && key !== null;
    const idx = list.findIndex((d) => d === targetItem || (hasKey && getRowKey(d) === key));
    if (idx !== -1) {
      const next = [...list];
      next[idx] = record;
      return next;
    }
    return wasNew ? [record, ...list] : list;
  }

  async function handleSaveDraft(saveOpts = {}) {
    if ((!isDirty() && !saveOpts.forceOverwrite) || saving) return;

    const targetItem = activeItem;
    const draftSnapshot = JSON.parse(JSON.stringify(draftItem));
    const initialSnapshot = JSON.parse(JSON.stringify(initialItemSnapshot));
    const wasNew = isNewItem;

    actionError = "";
    fieldErrors = {};
    conflictState = null;
    saving = true;
    let savedResult;
    try {
      if (onvalidate) {
        const validation = await onvalidate(draftSnapshot, initialSnapshot, { isNew: wasNew });
        if (typeof validation === "string" && validation.trim()) {
          actionError = validation;
          return;
        }
        if (validation && typeof validation === "object") {
          const entries = Object.entries(validation).filter(([, msg]) => msg);
          if (entries.length > 0) {
            fieldErrors = Object.fromEntries(entries);
            const shownKeys = new Set(effectiveColumns.map((c) => c.key));
            const unmatched = entries.filter(([k]) => !shownKeys.has(k)).map(([, msg]) => msg);
            if (unmatched.length > 0) actionError = unmatched.join(" ");
            return;
          }
        }
      }
      savedResult = await onsave?.(draftSnapshot, initialSnapshot, {
        isNew: wasNew,
        forceOverwrite: Boolean(saveOpts.forceOverwrite)
      });
      if (savedResult === false) return;
    } catch (err) {
      if (activeItem === targetItem && mode === "edit") {
        if (err?.status === 409) {
          conflictState = {
            message: err?.message || "This record was modified elsewhere (409 Conflict). Reload the latest version or overwrite.",
            draftSnapshot,
            initialSnapshot
          };
        } else {
          actionError = err?.message || "Failed to save changes";
        }
      }
      return;
    } finally {
      saving = false;
    }

    const savedRecord =
      savedResult && typeof savedResult === "object" && !Array.isArray(savedResult)
        ? savedResult
        : draftSnapshot;

    if (!serverSide || (savedResult && typeof savedResult === "object")) {
      if (data && Array.isArray(data)) {
        data = upsertRow(data, savedRecord, targetItem, wasNew);
      } else if (items && Array.isArray(items)) {
        items = upsertRow(items, savedRecord, targetItem, wasNew);
      }
    }

    if (activeItem === targetItem && mode === "edit") {
      activeItem = savedRecord;
      initialItemSnapshot = JSON.parse(JSON.stringify(savedRecord));
      mode = "list";
    }
  }

  async function handleInlineEdit(row, col, nextVal, prevVal) {
    if (nextVal === prevVal) return;
    actionError = "";
    const updated = { ...row, [col.key]: nextVal };
    try {
      const savedResult = await onsave?.(updated, row, { isNew: false, inlineField: col.key });
      if (savedResult === false) return;
      const savedRecord =
        savedResult && typeof savedResult === "object" && !Array.isArray(savedResult)
          ? savedResult
          : updated;
      if (data && Array.isArray(data)) {
        data = upsertRow(data, savedRecord, row, false);
      } else if (items && Array.isArray(items)) {
        items = upsertRow(items, savedRecord, row, false);
      }
    } catch (err) {
      actionError = err?.message || "Failed to save changes";
    }
  }

  function handleCancelDraft() {
    draftItem = {};
    initialItemSnapshot = {};
    actionError = "";
    fieldErrors = {};
    mode = "list";
  }

  // Escape / backdrop / close button on the drawer or modal: don't silently
  // drop unsaved edits. The explicit Cancel button still discards directly.
  function handleOverlayDismiss() {
    if (saving) return;
    if (mode === "edit" && isDirty() && typeof window !== "undefined" &&
        !window.confirm("Discard unsaved changes?")) return;
    handleCancelDraft();
  }

  function closeDeleteModal() {
    if (deleting) return;
    deleteModalOpen = false;
    itemToDelete = null;
    deleteError = "";
  }

  function handleArchiveItem(item) {
    openMenuIndex = null;
    onarchive?.(item);
  }

  // Global Actions handlers (Icon buttons on the same line as search/filter)
  function handleAddClick() {
    if (onadd) onadd();
    else handleCreate();
  }

  function handleExportClick() {
    if (onexport) {
      onexport(filteredDataset);
    } else if (typeof window !== "undefined") {
      const jsonStr = JSON.stringify(filteredDataset, null, 2);
      const blob = new Blob([jsonStr], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${title.toLowerCase().replace(/\s+/g, "_")}_export.json`;
      a.click();
      URL.revokeObjectURL(url);
    }
  }

  function handleImportClick() {
    if (onimport) onimport();
  }

  function handleSelectChildTab(child) {
    activeDetailTab = child.name;
    activeTab = child.name;
    if (child.route && activeItem) {
      const targetRoute = child.route(activeItem);
      onchildnavigate?.(activeItem, child, targetRoute);
    } else {
      onchildnavigate?.(activeItem, child);
    }
  }

  async function handleConflictReload() {
    if (!onreload || !activeItem) {
      conflictState = null;
      return;
    }
    try {
      const fresh = await onreload(activeItem);
      if (fresh && typeof fresh === "object") {
        activeItem = fresh;
        initialItemSnapshot = JSON.parse(JSON.stringify(fresh));
        draftItem = JSON.parse(JSON.stringify(fresh));
        if (data && Array.isArray(data)) {
          data = data.map((d) => (d === activeItem || (primaryKey && d?.[primaryKey] === fresh[primaryKey]) ? fresh : d));
        } else if (items && Array.isArray(items)) {
          items = items.map((d) => (d === activeItem || (primaryKey && d?.[primaryKey] === fresh[primaryKey]) ? fresh : d));
        }
      }
      conflictState = null;
      actionError = "";
    } catch (err) {
      actionError = err?.message || "Failed to reload latest record";
    }
  }

  async function handleConflictOverwrite() {
    await handleSaveDraft({ forceOverwrite: true });
  }

  function handleExecuteRowAction(actionItem, row) {
    openMenuIndex = null;
    if (actionItem.requireReason || actionItem.promptReason) {
      reasonModal = {
        open: true,
        actionItem,
        row,
        value: "",
        error: "",
        submitting: false
      };
      return;
    }
    if (actionItem.onclick) {
      actionItem.onclick(row);
      return;
    }
    const act = actionItem.action;
    if (act === "edit") {
      handleEdit(row);
    } else if (act === "view") {
      handleView(row);
    } else if (act === "child") {
      activeItem = row;
      initialItemSnapshot = JSON.parse(JSON.stringify(row));
      draftItem = JSON.parse(JSON.stringify(row));
      isNewItem = false;
      const targetChild = actionItem.child || effectiveChildResources[0];
      activeDetailTab = targetChild?.name || "child";
      mode = "edit";
      if (targetChild?.route) {
        onchildnavigate?.(row, targetChild, targetChild.route(row));
      } else {
        onchildnavigate?.(row, targetChild);
      }
    } else if (act === "archive") {
      handleArchiveItem(row);
    } else if (act === "delete") {
      promptDelete(row);
    }
  }

  async function submitReasonModal() {
    const act = reasonModal.actionItem;
    const row = reasonModal.row;
    if (!act || reasonModal.submitting) return;
    const trimmed = reasonModal.value.trim();
    if (act.reasonRequired !== false && !trimmed) {
      reasonModal.error = act.reasonError || "Please enter a reason.";
      return;
    }
    reasonModal.submitting = true;
    reasonModal.error = "";
    try {
      const key = act.reasonKey || "reason";
      await act.onclick?.(row, { reason: trimmed, [key]: trimmed });
      reasonModal = { open: false, actionItem: null, row: null, value: "", error: "", submitting: false };
    } catch (err) {
      reasonModal.error = err?.message || "Action failed";
      reasonModal.submitting = false;
    }
  }

  // Scaffolding Child Resource Navigation (Book -> Chapters -> Pages)
  function handleNavigateChild(item) {
    openMenuIndex = null;
    activeItem = item;
    initialItemSnapshot = JSON.parse(JSON.stringify(item));
    draftItem = JSON.parse(JSON.stringify(item));
    isNewItem = false;
    const targetChild = effectiveChildResources[0];
    activeDetailTab = targetChild?.name || "child";
    mode = "edit";

    if (targetChild?.route) {
      const targetRoute = targetChild.route(item);
      onchildnavigate?.(item, targetChild, targetRoute);
    } else {
      onchildnavigate?.(item, targetChild);
    }
  }

  function handleBreadcrumbClick(crumb, index) {
    breadcrumbs = breadcrumbs.slice(0, index + 1);
    onbreadcrumb?.(crumb, index);
  }

  function promptDelete(item) {
    openMenuIndex = null;
    itemToDelete = item;
    isBulkDelete = false;
    deleteError = "";
    deleteModalOpen = true;
  }

  function promptBulkDelete() {
    if (selected.length === 0) return;
    itemToDelete = null;
    isBulkDelete = true;
    deleteError = "";
    deleteModalOpen = true;
  }

  async function confirmDelete() {
    if (deleting) return;
    deleteError = "";
    deleting = true;

    try {
      if (isBulkDelete) {
        let deletedKeys;
        if (onbulkdelete) {
          const res = await onbulkdelete(selected);
          if (res === false) return;
          deletedKeys = new Set(selected.map(getRowKey));
        } else if (serverSide && ondelete) {
          deletedKeys = new Set();
          const results = await Promise.allSettled(
            selected.map(async (item) => {
              const r = await ondelete(item);
              if (r !== false) deletedKeys.add(getRowKey(item));
            })
          );
          const rejected = results.find((r) => r.status === "rejected");
          if (deletedKeys.size === 0 && rejected) {
            throw rejected.reason;
          }
        } else {
          deletedKeys = new Set(selected.map(getRowKey));
        }
        if (data && Array.isArray(data)) {
          data = data.filter((d) => !deletedKeys.has(getRowKey(d)));
        } else if (items && Array.isArray(items)) {
          items = items.filter((d) => !deletedKeys.has(getRowKey(d)));
        }
        selected = selected.filter((s) => !deletedKeys.has(getRowKey(s)));
        if (selected.length > 0) {
          deleteError = `${selected.length} item(s) could not be deleted.`;
          return;
        }
      } else if (itemToDelete) {
        const res = await ondelete?.(itemToDelete);
        if (res === false) return;
        const delKey = getRowKey(itemToDelete);
        selected = selected.filter((s) => getRowKey(s) !== delKey);
        if (data && Array.isArray(data)) {
          data = data.filter((d) => getRowKey(d) !== delKey);
        } else if (items && Array.isArray(items)) {
          items = items.filter((d) => getRowKey(d) !== delKey);
        }
        if (activeItem && getRowKey(activeItem) === delKey) {
          activeItem = null;
          mode = "list";
        }
      }
    } catch (err) {
      deleteError = err?.message || "Delete failed";
      return;
    } finally {
      deleting = false;
    }

    deleteModalOpen = false;
    itemToDelete = null;
  }

  function notifyParamsChange() {
    onchange?.({
      page: currentPage,
      perPage,
      sortKey,
      sortDirection,
      filters,
      search,
      conjunction,
      activeView
    });
  }

  function handleFilterChange() {
    currentPage = 1;
    notifyParamsChange();
  }

  // Server-side tables start empty: request the first page explicitly, keeping
  // any page the consumer supplied (FilterBar only reports user changes).
  onMount(() => {
    if (serverSide) notifyParamsChange();
  });

  function renderCellValue(item, col) {
    const val = item?.[col.key];
    if (col.render) return col.render(val, item);
    if (val === null || val === undefined || val === "") return "—";
    if (col.relationLabel !== undefined && col.relationLabel !== null) {
      if (typeof col.relationLabel === "function") {
        const lbl = col.relationLabel(val, item);
        if (lbl !== null && lbl !== undefined && lbl !== "") return lbl;
      } else if (typeof col.relationLabel === "string") {
        const lbl = item?.[col.relationLabel];
        if (lbl !== null && lbl !== undefined && lbl !== "") return lbl;
      } else if (col.relationLabel instanceof Map) {
        if (col.relationLabel.has(val)) return col.relationLabel.get(val);
        if (col.relationLabel.has(String(val))) return col.relationLabel.get(String(val));
      } else if (typeof col.relationLabel === "object") {
        const lbl = col.relationLabel[val] ?? col.relationLabel[String(val)];
        if (lbl !== null && lbl !== undefined && lbl !== "") return lbl;
      }
    }
    const opts = resolveOptions(col);
    if (Array.isArray(opts) && opts.length > 0) {
      const match =
        opts.find((o) => typeof o === "object" && o !== null && o.value === val) ??
        opts.find((o) => typeof o === "object" && o !== null && String(o.value) === String(val));
      if (match) return match.label ?? match.value;
    }
    return val;
  }

  function getDeleteMessage() {
    if (deleteConfirmMessage) {
      return typeof deleteConfirmMessage === "function"
        ? deleteConfirmMessage(isBulkDelete ? selected : itemToDelete)
        : deleteConfirmMessage;
    }
    if (isBulkDelete) {
      return `Are you sure you want to delete ${selected.length} items? This action cannot be undone.`;
    }
    const name = itemToDelete?.[effectivePrimaryKey] || itemToDelete?.name || itemToDelete?.title || "this item";
    return `Are you sure you want to delete "${name}"? This action cannot be undone.`;
  }

  // Click-outside listener for 3-dots menus
  $effect(() => {
    if (openMenuIndex === null) return;
    const handler = (e) => {
      if (!e.target.closest(".s-crud-menu-wrapper")) {
        openMenuIndex = null;
      }
    };
    document.addEventListener("pointerdown", handler);
    return () => document.removeEventListener("pointerdown", handler);
  });
</script>

<div
  class={cn("s-crud-view", styleClass, themeClass, className)}
  {...rest}
>
  {#snippet renderIcon(iconVal, px = 16)}
    {#if iconVal}
      {#if typeof iconVal === "string"}
        {#if iconVal.trim().startsWith("<")}
          {@html iconVal}
        {:else if /^[a-z0-9_]+$/i.test(iconVal.trim())}
          <span class={iconClassName} style="font-size: {px}px; line-height: 1;" aria-hidden="true">{iconVal.trim()}</span>
        {:else}
          <span aria-hidden="true">{iconVal}</span>
        {/if}
      {/if}
    {/if}
  {/snippet}
  <!-- SCAFFOLDING BREADCRUMBS BAR (e.g. Books > The Hobbit > Chapters) -->
  {#if breadcrumbs && breadcrumbs.length > 0}
    <nav class="s-crud-breadcrumbs" aria-label="Scaffolding Breadcrumb">
      {#each breadcrumbs as crumb, i}
        {#if i > 0}
          <span class="s-crud-crumb-separator">/</span>
        {/if}
        {#if i === breadcrumbs.length - 1}
          <span class="s-crud-crumb active">{crumb.label}</span>
        {:else}
          <button
            type="button"
            class="s-crud-crumb"
            onclick={() => handleBreadcrumbClick(crumb, i)}
          >
            {crumb.label}
          </button>
        {/if}
      {/each}
    </nav>
  {/if}

  <!-- DETAIL VIEW: EDIT MODE (PAGE VIEW) -->
  {#if mode === "edit" && detailMode === "page"}
    <div class="s-crud-subpage">
      <div class="s-crud-subpage-header">
        <div style="display: flex; align-items: center; gap: 12px;">
          <button
            type="button"
            class="s-crud-back-btn"
            onclick={handleCancelDraft}
          >
            {@render renderIcon(resolvedIcons.back, 16)}
            {resolvedLabels.back}
          </button>

          <h2 class="s-crud-title">
            {isNewItem ? `New ${singular}` : (activeItem?.[effectivePrimaryKey] || activeItem?.title || `Edit ${singular}`)}
          </h2>

          {#if isDirty()}
            <span class="s-crud-dirty-badge">● {resolvedLabels.unsavedChanges}</span>
          {/if}
        </div>

        {#if activeDetailTab === "details" || isNewItem}
          <div style="display: flex; gap: 8px;">
            <button
              type="button"
              class="s-crud-btn-cancel"
              onclick={handleCancelDraft}
            >{resolvedLabels.cancel}</button>
            <button
              type="button"
              class="s-crud-save-btn"
              disabled={!isDirty() || saving}
              onclick={handleSaveDraft}
            >
              {@render renderIcon(resolvedIcons.save, 16)}
              {saving ? resolvedLabels.saving : resolvedLabels.save}
            </button>
          </div>
        {/if}
      </div>

      {#if actionError}
        <div class="s-crud-action-error" role="alert" style="color: var(--t-error, #dc2626); background: color-mix(in srgb, var(--t-error, #dc2626) 10%, transparent); padding: 10px 14px; border-radius: 8px; margin-bottom: 12px; font-size: 13px;">
          {actionError}
        </div>
      {/if}

      {#if conflictState}
        <div class="s-crud-action-error" role="alert" style="display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; color: var(--t-error, #dc2626); background: color-mix(in srgb, var(--t-error, #dc2626) 10%, transparent); padding: 10px 14px; border-radius: 8px; margin-bottom: 12px; font-size: 13px;">
          <span>{conflictState.message}</span>
          <div style="display: flex; gap: 8px;">
            {#if onreload}
              <button type="button" class="s-crud-btn-cancel" onclick={handleConflictReload}>Reload</button>
            {/if}
            <button type="button" class="s-crud-btn-danger" disabled={saving} onclick={handleConflictOverwrite}>
              {saving ? "Overwriting..." : "Overwrite"}
            </button>
          </div>
        </div>
      {/if}

      {#if editPageSnippet}
        {@render editPageSnippet({ item: draftItem, isDirty: isDirty(), back: handleCancelDraft, save: handleSaveDraft, cancel: handleCancelDraft })}
      {:else}
        <div class="s-crud-subpage-card">
          <!-- SCAFFOLDING TABS (Details | Chapters | Pages) -->
          {#if effectiveChildResources.length > 0 && !isNewItem}
            <div class="s-crud-tabs-nav" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeDetailTab === "details"}
                class="s-crud-nav-tab"
                class:active={activeDetailTab === "details"}
                onclick={() => (activeDetailTab = "details")}
              >
                {@render renderIcon(resolvedIcons.details, 15)}
                <span>{singular} Details</span>
              </button>

              {#each effectiveChildResources as child}
                {@const count = child.count ? child.count(activeItem) : (activeItem && Array.isArray(activeItem[child.name]) ? activeItem[child.name].length : null)}
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeDetailTab === child.name}
                  class="s-crud-nav-tab"
                  class:active={activeDetailTab === child.name}
                  onclick={() => handleSelectChildTab(child)}
                >
                  {@render renderIcon(child.icon || resolvedIcons.childTab, 15)}
                  <span>{child.label || child.name}</span>
                  {#if count !== null && count !== undefined}
                    <span class="s-crud-tab-count">{count}</span>
                  {/if}
                </button>
              {/each}
            </div>
          {/if}

          <!-- TAB CONTENT: DETAILS (Input, Textarea, Select form) -->
          {#if activeDetailTab === "details" || isNewItem}
            <div class="s-crud-form-grid">
              {#each effectiveColumns.filter((c) => !c.hiddenInForm && !(isNewItem && c.hiddenOnCreate) && !(!isNewItem && c.hiddenOnEdit)) as col}
                {@const isImmutable = !isNewItem && Boolean(col.immutableOnEdit || col.readOnlyOnEdit || col.readOnly)}
                {@const colOptions = resolveOptions(col)}
                <div class="s-crud-form-field">
                  {#if (col.type === "select" || col.type === "badge" || Array.isArray(colOptions)) && colOptions}
                    <Select
                      {style}
                      {theme}
                      label={col.label || col.key}
                      options={colOptions}
                      searchable={col.searchable ?? true}
                      disabled={isImmutable}
                      placeholder={`Select ${col.label || col.key}...`}
                      bind:value={draftItem[col.key]}
                    />
                  {:else if col.type === "richtext" || col.type === "editor"}
                    <TextEditor
                      {style}
                      {theme}
                      label={col.label || col.key}
                      rows={col.rows || 6}
                      disabled={isImmutable}
                      placeholder={`Enter ${col.label || col.key}...`}
                      bind:value={draftItem[col.key]}
                    />
                  {:else if col.type === "file" || col.type === "dropzone"}
                    <FileUpload
                      {style}
                      {theme}
                      label={col.label || col.key}
                      accept={col.accept || ""}
                      multiple={Boolean(col.multiple)}
                      disabled={isImmutable}
                      bind:files={draftItem[col.key]}
                    />
                  {:else if col.type === "textarea" || col.type === "multiline"}
                    <Textarea
                      {style}
                      {theme}
                      label={col.label || col.key}
                      rows={col.rows || 3}
                      disabled={isImmutable}
                      placeholder={`Enter ${col.label || col.key}...`}
                      bind:value={draftItem[col.key]}
                    />
                  {:else}
                    <Input
                      {style}
                      {theme}
                      type={col.type === "number" ? "number" : col.type === "date" ? "date" : "text"}
                      label={col.label || col.key}
                      disabled={isImmutable}
                      placeholder={`Enter ${col.label || col.key}...`}
                      bind:value={draftItem[col.key]}
                    />
                  {/if}
                  {#if fieldErrors[col.key]}
                    <span class="s-crud-field-error" role="alert" style="display: block; color: var(--t-error, #dc2626); font-size: 12px; margin-top: 4px;">{fieldErrors[col.key]}</span>
                  {/if}
                </div>
              {/each}
            </div>

            <div class="s-crud-form-actions">
              <button
                type="button"
                class="s-crud-btn-cancel"
                onclick={handleCancelDraft}
              >Cancel</button>
              <button
                type="button"
                class="s-crud-save-btn"
                disabled={!isDirty() || saving}
                onclick={handleSaveDraft}
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>

          <!-- TAB CONTENT: CHILD RESOURCE (Embedded Sub-table for chapters, pages, etc.) -->
          {:else}
            {@const activeChild = effectiveChildResources.find((c) => c.name === activeDetailTab)}
            {@const childItems = activeChild ? (activeChild.getItems ? activeChild.getItems(activeItem) : (activeItem ? activeItem[activeChild.name] : [])) : []}
            {@const childCols = activeChild?.columns || (childItems && childItems[0] ? Object.keys(childItems[0]).filter((k) => k !== 'id').map((k) => ({ key: k, label: k.charAt(0).toUpperCase() + k.slice(1) })) : [{ key: "title", label: "Title" }])}

            <div class="s-crud-child-view">
              <div class="s-crud-child-header">
                <span class="text-sm font-semibold">{activeChild?.label || activeChild?.name} ({childItems?.length || 0})</span>
                {#if activeChild?.onadd && activeChild.allowAdd !== false}
                  <button
                    type="button"
                    class="s-crud-icon-btn primary"
                    title={`Add ${activeChild?.label || 'Item'}`}
                    onclick={() => activeChild.onadd(activeItem)}
                  >
                    {@render renderIcon(resolvedIcons.add, 16)}
                  </button>
                {/if}
              </div>

              {#if childItems && childItems.length > 0}
                <table class="s-crud-child-table">
                  <thead>
                    <tr>
                      {#each childCols as cCol}
                        <th>{cCol.label || cCol.key}</th>
                      {/each}
                    </tr>
                  </thead>
                  <tbody>
                    {#each childItems as cItem}
                      <tr>
                        {#each childCols as cCol}
                          <td>{cItem[cCol.key] ?? ''}</td>
                        {/each}
                      </tr>
                    {/each}
                  </tbody>
                </table>
              {:else}
                <div class="s-crud-child-empty">
                  No {activeChild?.label || activeChild?.name || 'items'} found for this {singular}.
                </div>
              {/if}
            </div>
          {/if}
        </div>
      {/if}
    </div>

  <!-- DETAIL VIEW: VIEW MODE (PAGE VIEW) -->
  {:else if mode === "view" && detailMode === "page"}
    <div class="s-crud-subpage">
      <div class="s-crud-subpage-header">
        <div style="display: flex; align-items: center; gap: 12px;">
          <button
            type="button"
            class="s-crud-back-btn"
            onclick={() => (mode = "list")}
          >
            {@render renderIcon(resolvedIcons.back, 16)}
            {resolvedLabels.back}
          </button>

          <h2 class="s-crud-title">
            {activeItem?.[effectivePrimaryKey] || activeItem?.title || `View ${singular}`}
          </h2>
        </div>

        {#if allowEdit}
          <div style="display: flex; gap: 8px;">
            <button
              type="button"
              class="s-crud-action-btn primary"
              onclick={() => handleEdit(activeItem)}
            >
              Edit
            </button>
          </div>
        {/if}
      </div>

      {#if viewPageSnippet}
        {@render viewPageSnippet({ item: activeItem, back: () => (mode = "list"), edit: () => handleEdit(activeItem), remove: () => promptDelete(activeItem) })}
      {:else}
        <div class="s-crud-subpage-card">
          <!-- SCAFFOLDING TABS (Details | Chapters) -->
          {#if effectiveChildResources.length > 0}
            <div class="s-crud-tabs-nav" role="tablist">
              <button
                type="button"
                role="tab"
                class="s-crud-nav-tab"
                class:active={activeDetailTab === "details"}
                onclick={() => (activeDetailTab = "details")}
              >
                <span>{singular} Details</span>
              </button>

              {#each effectiveChildResources as child}
                {@const count = child.count ? child.count(activeItem) : (activeItem && Array.isArray(activeItem[child.name]) ? activeItem[child.name].length : null)}
                <button
                  type="button"
                  role="tab"
                  class="s-crud-nav-tab"
                  class:active={activeDetailTab === child.name}
                  onclick={() => handleSelectChildTab(child)}
                >
                  <span>{child.label || child.name}</span>
                  {#if count !== null && count !== undefined}
                    <span class="s-crud-tab-count">{count}</span>
                  {/if}
                </button>
              {/each}
            </div>
          {/if}

          {#if activeDetailTab === "details"}
            <div class="s-crud-form-grid">
              {#each effectiveColumns as col}
                <div class="s-crud-form-field">
                  <span class="s-crud-form-label" style="opacity: 0.7;">{col.label || col.key}</span>
                  <span style="font-size: 15px; font-weight: 500;">{renderCellValue(activeItem, col)}</span>
                </div>
              {/each}
            </div>
          {:else}
            {@const activeChild = effectiveChildResources.find((c) => c.name === activeDetailTab)}
            {@const childItems = activeChild ? (activeChild.getItems ? activeChild.getItems(activeItem) : (activeItem ? activeItem[activeChild.name] : [])) : []}
            {@const childCols = activeChild?.columns || (childItems && childItems[0] ? Object.keys(childItems[0]).filter((k) => k !== 'id').map((k) => ({ key: k, label: k.charAt(0).toUpperCase() + k.slice(1) })) : [{ key: "title", label: "Title" }])}

            <div class="s-crud-child-view">
              {#if childItems && childItems.length > 0}
                <table class="s-crud-child-table">
                  <thead>
                    <tr>
                      {#each childCols as cCol}
                        <th>{cCol.label || cCol.key}</th>
                      {/each}
                    </tr>
                  </thead>
                  <tbody>
                    {#each childItems as cItem}
                      <tr>
                        {#each childCols as cCol}
                          <td>{cItem[cCol.key] ?? ''}</td>
                        {/each}
                      </tr>
                    {/each}
                  </tbody>
                </table>
              {:else}
                <div class="s-crud-child-empty">
                  No {activeChild?.label || activeChild?.name || 'items'} found for this {singular}.
                </div>
              {/if}
            </div>
          {/if}
        </div>
      {/if}
    </div>

  <!-- LIST VIEW (DEFAULT) -->
  {:else}
    <!-- HEADER -->
    {#if headerSnippet}
      {@render headerSnippet()}
    {:else if showHeader}
      <div class="s-crud-header">
        <div class="s-crud-title-group">
          <div class="s-crud-title-row">
            <h1 class="s-crud-title">{title}</h1>
            {#if showCountBadge}
              <span class="s-crud-count-badge">{totalItems}</span>
            {/if}
          </div>
          {#if subtitle}
            <p class="s-crud-subtitle">{subtitle}</p>
          {/if}
        </div>

        {#if headerActionsSnippet}
          <div class="s-crud-actions-group">
            {@render headerActionsSnippet()}
          </div>
        {/if}
      </div>
    {/if}

    <!-- FILTER BAR WITH GLOBAL ACTIONS (Add, Export, Import in same line) -->
    {#snippet filterActions()}
      <div class="s-crud-global-actions">
        {#if allowAdd && allowCreate}
          <button
            type="button"
            class="s-crud-icon-btn primary"
            title={resolvedLabels.add}
            aria-label={resolvedLabels.add}
            onclick={handleAddClick}
          >
            {@render renderIcon(resolvedIcons.add, 16)}
          </button>
        {/if}

        {#if allowExport}
          <button
            type="button"
            class="s-crud-icon-btn"
            title={resolvedLabels.export}
            aria-label={resolvedLabels.export}
            onclick={handleExportClick}
          >
            {@render renderIcon(resolvedIcons.export, 16)}
          </button>
        {/if}

        {#if allowImport}
          <button
            type="button"
            class="s-crud-icon-btn"
            title={resolvedLabels.import}
            aria-label={resolvedLabels.import}
            onclick={handleImportClick}
          >
            {@render renderIcon(resolvedIcons.import, 16)}
          </button>
        {/if}

        {#if globalActions && Array.isArray(globalActions)}
          {#each globalActions.filter((g) => g && g.visible !== false) as gAct}
            <button
              type="button"
              class="s-crud-icon-btn"
              class:primary={gAct.primary}
              disabled={gAct.disabled}
              title={gAct.title || gAct.label}
              aria-label={gAct.title || gAct.label}
              onclick={gAct.onclick}
            >
              {@render renderIcon(gAct.icon, 16)}
            </button>
          {/each}
        {/if}
      </div>
    {/snippet}

    {#if filtersSnippet}
      {@render filtersSnippet()}
    {:else if showFilterBar && hasFilterableFields}
      <div class="s-crud-filter-area">
        <FilterBar
          {style}
          {theme}
          fields={effectiveFilterFields}
          {discovery}
          bind:filters
          bind:search
          {showSearch}
          {enableSavedViews}
          {allowAddView}
          {searchPlaceholder}
          bind:conjunction
          bind:views
          bind:activeView
          {debounceMs}
          {onsearch}
          {onfiltersearch}
          actions={filterActions}
          onfilter={handleFilterChange}
        />
      </div>
    {:else if (allowAdd && allowCreate) || allowExport || allowImport || (globalActions && globalActions.length > 0)}
      <div class="s-crud-filter-area" style="display: flex; justify-content: flex-end;">
        {@render filterActions()}
      </div>
    {/if}

    <!-- BULK ACTIONS BAR (When items are selected) -->
    {#if selectable && selected.length > 0}
      {#if bulkActionsSnippet}
        {@render bulkActionsSnippet({ selectedItems: selected, clearSelection })}
      {:else}
        <div class="s-crud-bulk-bar">
          <div class="s-crud-bulk-info">
            <span>{selected.length} {selected.length === 1 ? 'item' : 'items'} selected</span>
            <button
              type="button"
              class="s-crud-bulk-clear-btn"
              onclick={clearSelection}
            >Deselect all</button>
          </div>

          <div class="s-crud-bulk-actions">
            {#if allowDelete}
              <button
                type="button"
                class="s-crud-bulk-delete-btn"
                onclick={promptBulkDelete}
              >
                {@render renderIcon(resolvedIcons.delete, 15)}
                {resolvedLabels.deleteSelected}
              </button>
            {/if}
          </div>
        </div>
      {/if}
    {/if}

    <!-- DATA TABLE -->
    {#if actionError && mode === "list"}
      <div class="s-crud-action-error" role="alert" style="color: var(--t-error, #dc2626); background: color-mix(in srgb, var(--t-error, #dc2626) 10%, transparent); padding: 10px 14px; border-radius: 8px; margin-bottom: 12px; font-size: 13px;">
        {actionError}
      </div>
    {/if}
    <div class="s-crud-table-container" aria-busy={loading}>
      {#if loading}
        <div class="s-crud-loading-bar" style="padding:8px 14px;font-size:12.5px;color:var(--t-text-hint);border-bottom:1px solid var(--t-card-border-color,#e2e8f0);">Loading...</div>
      {/if}
      <div class="s-crud-table-scroll">
        <table class="s-crud-table">
          <thead>
            <tr>
              {#if selectable}
                <th class="s-crud-cell-check">
                  <input
                    type="checkbox"
                    class="s-crud-checkbox"
                    checked={isAllSelected}
                    onchange={toggleSelectAll}
                    aria-label="Select all rows"
                  />
                </th>
              {/if}

              {#each effectiveColumns as col}
                <th
                  class:sortable={col.sortable !== false}
                  style={col.width ? `width: ${col.width};` : ""}
                  tabindex={col.sortable !== false ? 0 : undefined}
                  aria-sort={col.sortable !== false ? (sortKey === col.key ? (sortDirection === "asc" ? "ascending" : "descending") : "none") : undefined}
                  onclick={() => handleSort(col)}
                  onkeydown={(e) => { if (col.sortable !== false && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); handleSort(col); } }}
                >
                  <span>{col.label || col.key}</span>
                  {#if col.sortable !== false && sortKey === col.key}
                    <span class="s-crud-sort-icon">
                      {@render renderIcon(sortDirection === 'asc' ? resolvedIcons.sortAsc : resolvedIcons.sortDesc, 14)}
                    </span>
                  {/if}
                </th>
              {/each}

              <!-- 3-Dots Action Menu Column Header -->
              <th class="s-crud-cell-actions" aria-label="Row actions"></th>
            </tr>
          </thead>

          <tbody>
            {#if currentPaginatedList.length === 0}
              <tr>
                <td colspan={effectiveColumns.length + (selectable ? 1 : 0) + 1}>
                  {#if emptySnippet}
                    {@render emptySnippet()}
                  {:else}
                    <div class="s-crud-empty">
                      <div class="s-crud-empty-icon">
                        {@render renderIcon(resolvedIcons.empty, 24)}
                      </div>
                      <h4 class="s-crud-empty-title">No items found</h4>
                      <p class="s-crud-empty-desc">
                        {#if filters.length > 0 || search}
                          No results match your active filters or search. Try clearing filters to see more results.
                        {:else}
                          Get started by adding your first {singular}.
                        {/if}
                      </p>
                    </div>
                  {/if}
                </td>
              </tr>
            {:else}
              {#each currentPaginatedList as row, idx (getRowKey(row) ?? idx)}
                {@const isSelected = isRowSelected(row)}
                <tr class:selected={isSelected}>
                  {#if selectable}
                    <td class="s-crud-cell-check">
                      <input
                        type="checkbox"
                        class="s-crud-checkbox"
                        checked={isSelected}
                        onchange={() => toggleSelectItem(row)}
                        aria-label="Select row"
                      />
                    </td>
                  {/if}

                  {#each effectiveColumns as col}
                    <td>
                      {#if col.inlineEdit && allowEdit}
                        <InlineEdit
                          {style}
                          {theme}
                          aria-label={col.label || col.key}
                          value={String(row[col.key] ?? "")}
                          onUpdate={(next, prev) => handleInlineEdit(row, col, next, prev)}
                        />
                      <!-- PRIMARY / TITLE COLUMN: Clicking opens View/Edit directly -->
                      {:else if col.key === effectivePrimaryKey}
                        <button
                          type="button"
                          class="s-crud-title-link"
                          onclick={() => handleTitleClick(row)}
                          title={`Click to ${titleAction}`}
                        >
                          <span>{renderCellValue(row, col)}</span>
                        </button>
                      {:else if cellSnippet}
                        {@render cellSnippet({ item: row, column: col, value: row[col.key] })}
                      {:else if col.type === "badge"}
                        {@const val = String(row[col.key] || "").toLowerCase()}
                        <span class="s-crud-badge s-crud-badge-{val}">
                          {row[col.key]}
                        </span>
                      {:else if col.type === "tags" && Array.isArray(row[col.key])}
                        {#each row[col.key] as tag}
                          <span class="s-crud-tag">{tag}</span>
                        {/each}
                      {:else}
                        {renderCellValue(row, col)}
                      {/if}
                    </td>
                  {/each}

                  <!-- 3-DOTS ACTION MENU (Configured via actions prop) -->
                  <td class="s-crud-cell-actions">
                    <div class="s-crud-menu-wrapper">
                      <button
                        type="button"
                        class="s-crud-menu-trigger"
                        class:active={openMenuIndex === idx}
                        onclick={(e) => {
                          e.stopPropagation();
                          openMenuIndex = openMenuIndex === idx ? null : idx;
                        }}
                        aria-label={resolvedLabels.actions}
                        title={resolvedLabels.actions}
                      >
                        {@render renderIcon(resolvedIcons.more, 18)}
                      </button>

                      {#if openMenuIndex === idx}
                        <div class="s-crud-dropdown-menu">
                          {#if rowActionsSnippet}
                            {@render rowActionsSnippet({ item: row, view: () => handleView(row), edit: () => handleEdit(row), archive: () => handleArchiveItem(row), remove: () => promptDelete(row) })}
                          {:else}
                            {#each getRowActions(row) as act}
                              <button
                                type="button"
                                class="s-crud-menu-item"
                                class:danger={act.danger}
                                disabled={act.disabled}
                                onclick={() => handleExecuteRowAction(act, row)}
                              >
                                {#if act.icon}
                                  <span class="s-crud-menu-icon">
                                    {@render renderIcon(act.icon, 16)}
                                  </span>
                                {/if}
                                <span>{act.label}</span>
                              </button>
                            {/each}
                          {/if}
                        </div>
                      {/if}
                    </div>
                  </td>
                </tr>
              {/each}
            {/if}
          </tbody>
        </table>
      </div>

      <!-- PAGINATION BAR -->
      {#if pagination && (totalItems > 0 || currentPage > 1)}
        <div class="s-crud-pagination-bar">
          <div class="s-crud-pagination-left">
            <span>
              {#if hasKnownTotal}
                Showing {(currentPage - 1) * perPage + 1} to {Math.min(currentPage * perPage, totalItems)} of {totalItems} items
              {:else}
                Page {currentPage} ({currentPaginatedList.length} items)
              {/if}
            </span>
            <label style="display: flex; align-items: center; gap: 6px;">
              <span>Rows:</span>
              <select
                class="s-crud-per-page-select"
                bind:value={perPage}
                onchange={() => { currentPage = 1; notifyParamsChange(); }}
              >
                {#each perPageOptions as count}
                  <option value={count}>{count}</option>
                {/each}
              </select>
            </label>
          </div>

          <div class="s-crud-pagination-nav">
            <button
              type="button"
              class="s-crud-page-btn"
              disabled={currentPage <= 1}
              onclick={() => { currentPage--; notifyParamsChange(); }}
              aria-label={resolvedLabels.previousPage}
            >{@render renderIcon(resolvedIcons.prev, 16)}</button>

            {#if hasKnownTotal}
              {#each visiblePages as p}
                {#if p === "..."}
                  <span style="padding: 0 4px; opacity: 0.5;">...</span>
                {:else}
                  <button
                    type="button"
                    class="s-crud-page-btn"
                    class:active={p === currentPage}
                    onclick={() => { currentPage = p; notifyParamsChange(); }}
                  >{p}</button>
                {/if}
              {/each}
            {:else}
              <button type="button" class="s-crud-page-btn active">{currentPage}</button>
            {/if}

            <button
              type="button"
              class="s-crud-page-btn"
              disabled={hasKnownTotal ? currentPage >= totalPages : currentPaginatedList.length < perPage}
              onclick={() => { currentPage++; notifyParamsChange(); }}
              aria-label={resolvedLabels.nextPage}
            >{@render renderIcon(resolvedIcons.next, 16)}</button>
          </div>
        </div>
      {/if}
    </div>
  {/if}

  <!-- DETAIL VIEW: DRAWER / MODAL MODES -->
  {#snippet overlayDetailBody()}
    {#if mode === "edit"}
      {#if editPageSnippet}
        {@render editPageSnippet({ item: draftItem, isDirty: isDirty(), back: handleCancelDraft, save: handleSaveDraft, cancel: handleCancelDraft })}
      {:else}
        {#if actionError}
          <div class="s-crud-action-error" role="alert" style="color: var(--t-error, #dc2626); background: color-mix(in srgb, var(--t-error, #dc2626) 10%, transparent); padding: 10px 14px; border-radius: 8px; margin-bottom: 12px; font-size: 13px;">
            {actionError}
          </div>
        {/if}
        <div class="s-crud-form-grid">
          {#each effectiveColumns as col}
            {@const colOptions = resolveOptions(col)}
            <div class="s-crud-form-field">
              {#if (col.type === "select" || col.type === "badge" || Array.isArray(colOptions)) && colOptions}
                <Select
                  {style}
                  {theme}
                  label={col.label || col.key}
                  options={colOptions}
                  searchable={col.searchable ?? true}
                  placeholder={`Select ${col.label || col.key}...`}
                  bind:value={draftItem[col.key]}
                />
              {:else if col.type === "textarea" || col.type === "multiline"}
                <Textarea
                  {style}
                  {theme}
                  label={col.label || col.key}
                  rows={col.rows || 3}
                  placeholder={`Enter ${col.label || col.key}...`}
                  bind:value={draftItem[col.key]}
                />
              {:else}
                <Input
                  {style}
                  {theme}
                  type={col.type === "number" ? "number" : col.type === "date" ? "date" : "text"}
                  label={col.label || col.key}
                  placeholder={`Enter ${col.label || col.key}...`}
                  bind:value={draftItem[col.key]}
                />
              {/if}
              {#if fieldErrors[col.key]}
                <span class="s-crud-field-error" role="alert" style="display: block; color: var(--t-error, #dc2626); font-size: 12px; margin-top: 4px;">{fieldErrors[col.key]}</span>
              {/if}
            </div>
          {/each}
        </div>
        <div class="s-crud-form-actions" style="margin-top: 16px;">
          <button type="button" class="s-crud-btn-cancel" onclick={handleCancelDraft}>Cancel</button>
          <button type="button" class="s-crud-save-btn" disabled={!isDirty() || saving} onclick={handleSaveDraft}>
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      {/if}
    {:else if mode === "view"}
      {#if viewPageSnippet}
        {@render viewPageSnippet({ item: activeItem, back: () => (mode = "list"), edit: () => handleEdit(activeItem), remove: () => promptDelete(activeItem) })}
      {:else}
        <div class="s-crud-form-grid">
          {#each effectiveColumns as col}
            <div class="s-crud-form-field">
              <span class="s-crud-form-label" style="opacity: 0.7;">{col.label || col.key}</span>
              <span style="font-size: 15px; font-weight: 500;">{renderCellValue(activeItem, col)}</span>
            </div>
          {/each}
        </div>
        {#if allowEdit}
          <div class="s-crud-form-actions" style="margin-top: 16px;">
            <button type="button" class="s-crud-action-btn primary" onclick={() => handleEdit(activeItem)}>Edit</button>
          </div>
        {/if}
      {/if}
    {/if}
  {/snippet}

  {#if detailMode === "drawer" && (mode === "edit" || mode === "view")}
    <Drawer
      {style}
      {theme}
      bind:open={() => true, (v) => { if (!v) handleOverlayDismiss(); }}
      position={drawerPosition}
      title={mode === "edit" ? (isNewItem ? `New ${singular}` : (activeItem?.[effectivePrimaryKey] || activeItem?.title || `Edit ${singular}`)) : (activeItem?.[effectivePrimaryKey] || activeItem?.title || `View ${singular}`)}
    >
      {@render overlayDetailBody()}
    </Drawer>
  {:else if detailMode === "modal" && (mode === "edit" || mode === "view")}
    <Modal
      {style}
      {theme}
      size={modalSize}
      bind:open={() => true, (v) => { if (!v) handleOverlayDismiss(); }}
      title={mode === "edit" ? (isNewItem ? `New ${singular}` : (activeItem?.[effectivePrimaryKey] || activeItem?.title || `Edit ${singular}`)) : (activeItem?.[effectivePrimaryKey] || activeItem?.title || `View ${singular}`)}
    >
      {@render overlayDetailBody()}
    </Modal>
  {/if}

  <!-- DELETE CONFIRMATION MODAL -->
  {#if deleteModalOpen}
    <div
      use:portal
      use:dialog={{ onclose: closeDeleteModal }}
      class={cn("s-crud-modal-overlay", styleClass, themeClass)}
      transition:fade={{ duration: 150 }}
      role="dialog"
      aria-modal="true"
      aria-labelledby={deleteTitleId}
    >
      <div
        class="s-crud-delete-modal"
        transition:scale={{ start: 0.95, duration: 150 }}
      >
        {#if deleteModalSnippet}
          {@render deleteModalSnippet({
            item: itemToDelete,
            isBulk: isBulkDelete,
            count: selected.length,
            confirm: confirmDelete,
            cancel: () => { deleteModalOpen = false; itemToDelete = null; }
          })}
        {:else}
          <div class="s-crud-modal-icon-title">
            <div class="s-crud-modal-warning-icon">
              {@render renderIcon(resolvedIcons.warning, 22)}
            </div>
            <h3 id={deleteTitleId} class="s-crud-modal-title">
              {isBulkDelete ? `Delete ${selected.length} items` : deleteConfirmTitle}
            </h3>
          </div>

          <p class="s-crud-modal-desc">{getDeleteMessage()}</p>

          {#if deleteError}
            <div class="s-crud-action-error" role="alert" style="color: var(--t-error, #dc2626); background: color-mix(in srgb, var(--t-error, #dc2626) 10%, transparent); padding: 8px 12px; border-radius: 6px; margin-bottom: 12px; font-size: 13px;">
              {deleteError}
            </div>
          {/if}

          <div class="s-crud-modal-actions">
            <button
              type="button"
              class="s-crud-btn-cancel"
              disabled={deleting}
              onclick={closeDeleteModal}
            >Cancel</button>
            <button
              type="button"
              class="s-crud-btn-danger"
              disabled={deleting}
              onclick={confirmDelete}
            >{deleting ? "Deleting..." : "Delete"}</button>
          </div>
        {/if}
      </div>
    </div>
  {/if}

  {#if reasonModal.open}
    <div
      class={`s-crud-modal-backdrop ${styleClass} ${themeClass}`}
      use:portal
      transition:fade={{ duration: 150 }}
    >
      <div
        class="s-crud-modal-dialog"
        role="dialog"
        aria-modal="true"
        transition:scale={{ duration: 160, start: 0.96 }}
      >
        <h3 class="s-crud-modal-title">
          {reasonModal.actionItem?.reasonTitle || reasonModal.actionItem?.label || "Provide Reason"}
        </h3>
        <div style="margin: 12px 0;">
          <Textarea
            {style}
            {theme}
            label={reasonModal.actionItem?.reasonLabel || "Reason"}
            placeholder={reasonModal.actionItem?.reasonPlaceholder || "Enter reason..."}
            rows={3}
            bind:value={reasonModal.value}
          />
        </div>
        {#if reasonModal.error}
          <div class="s-crud-action-error" role="alert" style="color: var(--t-error, #dc2626); background: color-mix(in srgb, var(--t-error, #dc2626) 10%, transparent); padding: 8px 12px; border-radius: 6px; margin-bottom: 12px; font-size: 13px;">
            {reasonModal.error}
          </div>
        {/if}
        <div class="s-crud-modal-actions">
          <button
            type="button"
            class="s-crud-btn-cancel"
            disabled={reasonModal.submitting}
            onclick={() => (reasonModal = { open: false, actionItem: null, row: null, value: "", error: "", submitting: false })}
          >Cancel</button>
          <button
            type="button"
            class={reasonModal.actionItem?.danger ? "s-crud-btn-danger" : "s-crud-save-btn"}
            disabled={reasonModal.submitting}
            onclick={submitReasonModal}
          >{reasonModal.submitting ? "Submitting..." : (reasonModal.actionItem?.reasonSubmitLabel || reasonModal.actionItem?.label || "Confirm")}</button>
        </div>
      </div>
    </div>
  {/if}
</div>
