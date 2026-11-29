/**
 * Shared accessible dialog action:
 * - Escape to close
 * - Focus trap (Tab / Shift+Tab)
 * - Focus restoration on unmount
 * - Reference-counted body scroll lock
 */
let scrollLockCount = 0;
let previousBodyOverflow = "";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

function getFocusable(root) {
  return Array.from(root.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
    (el) => el.offsetParent !== null || el === document.activeElement
  );
}

/**
 * @param {HTMLElement} node
 * @param {{ onclose?: () => void, lockScroll?: boolean }} [params]
 */
export function dialog(node, params = {}) {
  let currentParams = params || {};
  const previouslyFocused =
    typeof document !== "undefined" ? document.activeElement : null;

  const shouldLock = currentParams.lockScroll !== false;
  if (shouldLock && typeof document !== "undefined") {
    if (scrollLockCount === 0) {
      previousBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    scrollLockCount++;
  }

  // Move focus into the dialog if it isn't already inside
  if (typeof requestAnimationFrame !== "undefined") {
    requestAnimationFrame(() => {
      if (!node.isConnected) return;
      if (!node.contains(document.activeElement)) {
        const focusables = getFocusable(node);
        if (focusables.length > 0) {
          focusables[0].focus();
        } else {
          if (!node.hasAttribute("tabindex")) node.setAttribute("tabindex", "-1");
          node.focus();
        }
      }
    });
  }

  let closed = false;
  function triggerClose() {
    if (closed) return;
    closed = true;
    currentParams.onclose?.();
  }

  function handleKeydown(e) {
    if (e.key === "Escape") {
      if (e.defaultPrevented) return;
      e.preventDefault();
      e.stopPropagation();
      triggerClose();
      return;
    }

    if (e.key === "Tab") {
      const focusables = getFocusable(node);
      if (focusables.length === 0) {
        e.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || !node.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last || !node.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    }
  }

  document.addEventListener("keydown", handleKeydown);

  return {
    update(nextParams) {
      currentParams = nextParams || {};
      closed = false;
    },
    destroy() {
      document.removeEventListener("keydown", handleKeydown);
      if (shouldLock && typeof document !== "undefined") {
        scrollLockCount = Math.max(0, scrollLockCount - 1);
        if (scrollLockCount === 0) {
          document.body.style.overflow = previousBodyOverflow;
        }
      }
      if (previouslyFocused && typeof previouslyFocused.focus === "function" && previouslyFocused.isConnected) {
        previouslyFocused.focus();
      }
    },
  };
}
