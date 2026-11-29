// Must be imported before `prismjs` so Prism does not auto-highlight the host page.
if (typeof globalThis !== "undefined") {
  globalThis.Prism = { ...(globalThis.Prism || {}), manual: true };
}
