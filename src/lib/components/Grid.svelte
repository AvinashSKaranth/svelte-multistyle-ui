<script>
  import "./grid-styles.css";
  import { getMultistyleDefaults } from "../config.js";
  import { cn } from "../utils/cn.js";

  /** @type {{ style?: string, theme?: string, class?: string, [key: string]: any }} */


  let {
    style: styleProp,
    theme: themeProp,
    columns = 1,
    gap = "8px",
    rows = undefined,
    fill = false,
    align = "stretch",
    justify = "start",
    minColumnWidth = undefined,
    class: className = "",
    children,
    ...rest
  } = $props();

  // columns: number → repeat(n, 1fr); "auto"/"auto-fill" + minColumnWidth →
  // responsive auto-fill grid; any other string used verbatim.
  const alignItems = {
    start: "flex-start",
    center: "center",
    end: "flex-end",
    stretch: "stretch",
    baseline: "baseline",
  };
  const justifyItems = {
    start: "start",
    center: "center",
    end: "end",
    stretch: "stretch",
    between: "space-between",
    around: "space-around",
    evenly: "space-evenly",
  };

  const _cfg = getMultistyleDefaults();
  const style = $derived(styleProp ?? _cfg.style);
  const theme = $derived(themeProp ?? _cfg.theme);

  const templateColumns = $derived(
    minColumnWidth && (columns === "auto" || columns === "auto-fill")
      ? `repeat(auto-fill, minmax(${minColumnWidth}, 1fr))`
      : typeof columns === "number"
        ? `repeat(${columns}, 1fr)`
        : columns
  );

  const styleStr = $derived(
    `display:grid;grid-template-columns:${templateColumns};${rows ? `grid-template-rows:${rows};` : ""}gap:${gap};align-items:${alignItems[align] ?? align};justify-items:${justifyItems[justify] ?? justify};${fill ? "width:100%;" : ""}`
  );
</script>

<div class={cn("s-grid", `s-grid-${style}`, `theme-${theme}`, className)} style={styleStr} {...rest}>
  {@render children?.()}
</div>