// Global configuration
export { defaults, iconClass, initMultistyleUI } from "./config.js";

// Theme system — structured config + CSS generator (runtime API for custom themes)
export { themes, generateThemeCss, resolveLight, resolveDark, applyThemeToElement, hexToHsl, hslToCss, invert, invertHex, styleFonts, fontOptions, SYSTEM_FONT } from "./themes/index.js";

// Actions
export { portal } from "./actions/portal.js";

// Class merge helper (tailwind-merge backed) for overriding component classes
export { cn } from "./utils/cn.js";

// Form Components
export { default as SortableList } from "./components/SortableList.svelte";
export { default as Input } from "./components/Input.svelte";
export { default as Button } from "./components/Button.svelte";
export { default as IconButton } from "./components/IconButton.svelte";
export { default as Textarea } from "./components/Textarea.svelte";
export { default as InlineEdit } from "./components/InlineEdit.svelte";
export { default as TextEditor } from "./components/TextEditor.svelte";
export { default as CodeEditor } from "./components/CodeEditor.svelte";
export { default as Select } from "./components/Select.svelte";
export { default as MultiSelect } from "./components/MultiSelect.svelte";
export { default as Checkbox } from "./components/Checkbox.svelte";
export { default as Radio } from "./components/Radio.svelte";
export { default as Toggle } from "./components/Toggle.svelte";
export { default as Slider } from "./components/Slider.svelte";
export { default as FileUpload } from "./components/FileUpload.svelte";
export { default as DatePicker } from "./components/DatePicker.svelte";
export { default as DropdownMenu } from "./components/DropdownMenu.svelte";

// Layout Components
export { default as Card } from "./components/Card.svelte";
export { default as Divider } from "./components/Divider.svelte";
export { default as Tabs } from "./components/Tabs.svelte";
export { default as Carousel } from "./components/Carousel.svelte";
export { default as Accordion } from "./components/Accordion.svelte";
export { default as Modal } from "./components/Modal.svelte";
export { default as Drawer } from "./components/Drawer.svelte";
export { default as CommandPalette } from "./components/CommandPalette.svelte";
export { default as Row } from "./components/Row.svelte";
export { default as Column } from "./components/Column.svelte";
export { default as Grid } from "./components/Grid.svelte";

// Navigation Components
export { default as Breadcrumb } from "./components/Breadcrumb.svelte";
export { default as Pagination } from "./components/Pagination.svelte";
export { default as Stepper } from "./components/Stepper.svelte";

// Data Display Components
export { default as Avatar } from "./components/Avatar.svelte";
export { default as Chip } from "./components/Chip.svelte";
export { default as Tooltip } from "./components/Tooltip.svelte";
export { default as ProgressBar } from "./components/ProgressBar.svelte";
export { default as Table } from "./components/Table.svelte";
export { default as Spinner } from "./components/Spinner.svelte";
export { default as Skeleton } from "./components/Skeleton.svelte";
export { default as ButtonGroup } from "./components/ButtonGroup.svelte";

// Feedback Components
export { default as Alert } from "./components/Alert.svelte";
export { default as Rating } from "./components/Rating.svelte";
export { default as Popover } from "./components/Popover.svelte";
export { default as Toast } from "./components/Toast.svelte";

// Chart Components
export { default as BarChart } from "./components/charts/BarChart.svelte";
export { default as LineChart } from "./components/charts/LineChart.svelte";
export { default as PieChart } from "./components/charts/PieChart.svelte";
export { default as DoughnutChart } from "./components/charts/DoughnutChart.svelte";
export { default as RadarChart } from "./components/charts/RadarChart.svelte";
export { default as PolarAreaChart } from "./components/charts/PolarAreaChart.svelte";
export { default as ScatterChart } from "./components/charts/ScatterChart.svelte";
export { default as BubbleChart } from "./components/charts/BubbleChart.svelte";
export { default as StackedBarChart } from "./components/charts/StackedBarChart.svelte";
export { default as StackedLineChart } from "./components/charts/StackedLineChart.svelte";
export { default as ComboChart } from "./components/charts/ComboChart.svelte";
export { default as MermaidChart } from "./components/charts/MermaidChart.svelte";

// Advanced Components
export { default as GraphEditor } from "./components/GraphEditor.svelte";
export { createGraph, createGraphNode, connectGraphNodes, graphNodeTypes, runGraph, parseGraph, orientFlowGraph } from "./graph/index.js";
export { default as FAB } from "./components/FAB.svelte";

// Aggregate / List & Filter Components
export { default as FilterBar } from "./components/FilterBar.svelte";
export { default as CrudView } from "./components/CrudView.svelte";
export { filterItems, getOperatorsForType, evaluateCondition, serializeDbmrQuery, buildDbmrFilterAst, serializeDbmrQueryBody } from "./utils/filter.js";
export { normalizeDiscovery, mapOptionsToCrudProps, createDbmrClient } from "./utils/dbmr.js";

