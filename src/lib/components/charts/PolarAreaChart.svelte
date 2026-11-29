<script>
  import Chart from "./Chart.svelte";
  /** @type {{ style?: string, theme?: string, class?: string, [key: string]: any }} */

  let { data, series, labels, title, height, legend, animated, options, style, theme, class: className = "", ...rest } = $props();
</script>
<Chart type="polarArea" {data} {series} {labels} {title} {height} {legend} {animated} {options} {style} {theme} class={className} {...rest} />
