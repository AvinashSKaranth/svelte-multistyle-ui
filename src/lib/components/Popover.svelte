<script>
  import "./popover-styles.css";
  import { getMultistyleDefaults  } from "../config.js";
  import { fly } from "svelte/transition";
  import { cn } from "../utils/cn.js";

  /** @type {{ style?: string, theme?: string, class?: string, [key: string]: any }} */


  let {
    style: styleProp,
    theme: themeProp,
    children,
    content,
    position = "top",
    open = $bindable(false),
    trigger = "click",
    class: className = "",
    ...rest
  } = $props();

  const _cfg = getMultistyleDefaults();


  const style = $derived(styleProp ?? _cfg.style);
  const theme = $derived(themeProp ?? _cfg.theme);
  const styleClass = $derived(`s-popover-${style}`);
  const themeClass = $derived(`theme-${theme}`);

  const uid = $props.id();
  const popoverId = `popover-${uid}`;
  let popoverEl = $state(null);
  let triggerEl = $state(null);
  let isOpen = $state(false);

  const effectiveOpen = $derived(open !== undefined ? open : isOpen);

  function toggle() {
    if (trigger === "click") {
      if (open !== undefined) open = !open;
      else isOpen = !isOpen;
    }
  }

  function show() {
    if (trigger === "hover") {
      if (open !== undefined) open = true;
      else isOpen = true;
    }
  }

  function hide() {
    if (trigger === "hover") {
      if (open !== undefined) open = false;
      else isOpen = false;
    }
  }

  function closeFromOutside() {
    if (open !== undefined) open = false;
    else isOpen = false;
  }

  // Click outside / Escape
  $effect(() => {
    if (!effectiveOpen) return;
    const handler = (e) => {
      if (popoverEl && !popoverEl.contains(e.target) && triggerEl && !triggerEl.contains(e.target)) {
        closeFromOutside();
      }
    };
    const keyHandler = (e) => {
      if (e.key === "Escape") closeFromOutside();
    };
    document.addEventListener("pointerdown", handler);
    document.addEventListener("keydown", keyHandler);
    return () => {
      document.removeEventListener("pointerdown", handler);
      document.removeEventListener("keydown", keyHandler);
    };
  });
</script>

<div
  class={cn("s-popover-wrapper", styleClass, themeClass, className)}
  onmouseenter={trigger === "hover" ? show : undefined}
  onmouseleave={trigger === "hover" ? hide : undefined}
  {...rest}
>
  <div
    bind:this={triggerEl}
    class="s-popover-trigger"
    onclick={toggle}
    onkeydown={(e) => {
      // A nested button/link handles its own Enter/Space (native click bubbles to onclick).
      if (e.target !== e.currentTarget) return;
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
    }}
    role="button"
    tabindex="0"
    aria-haspopup="dialog"
    aria-controls={popoverId}
    aria-expanded={effectiveOpen}
  >
    {@render children?.()}
  </div>

  {#if effectiveOpen}
    <div
      bind:this={popoverEl}
      id={popoverId}
      class="s-popover popover-{position}"
      transition:fly={{
        y: position === "bottom" ? -8 : position === "top" ? 8 : 0,
        x: position === "right" ? -8 : position === "left" ? 8 : 0,
        duration: 150,
        opacity: 0
      }}
      role="dialog"
    >
      <div class="s-popover-arrow"></div>
      <div class="s-popover-content">
        {#if typeof content === "string"}
          <p style="margin:0">{content}</p>
        {:else}
          {@render content?.()}
        {/if}
      </div>
    </div>
  {/if}
</div>
