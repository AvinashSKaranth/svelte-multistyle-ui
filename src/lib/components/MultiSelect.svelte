<script>
  import Select from "./Select.svelte";

  /** @type {{ style?: string, theme?: string, class?: string, [key: string]: any }} */


  let {
    selected = $bindable([]),
    options = [],
    placeholder = "Select...",
    label = "",
    disabled = false,
    search = false,
    searchable = false,
    searchPlaceholder = "Search...",
    style: styleProp,
    theme: themeProp,
    class: className = "",
    ...rest
  } = $props();
</script>

<Select
  multiple={true}
  bind:selected
  {options}
  {placeholder}
  {label}
  {disabled}
  search={search || searchable}
  {searchPlaceholder}
  style={styleProp}
  theme={themeProp}
  class={className}
  {...rest}
/>
