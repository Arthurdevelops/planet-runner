/** Creates an element with an optional class and text content. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

/** Wraps one of our static SVG icons (never user content) in a span. */
export function icon(svg: string, className = "icon"): HTMLSpanElement {
  const span = el("span", className);
  span.innerHTML = svg;
  return span;
}

/** Keyboard key rendered as a keycap. */
export function keycap(key: string): HTMLElement {
  return el("kbd", "key", keyLabel(key));
}

/** Human label of a `KeyboardEvent.key` / `code` value. */
export function keyLabel(key: string): string {
  if (key === "Escape") return "Échap";
  if (key === "Space") return "Espace";
  if (key.startsWith("Digit")) return key.slice("Digit".length);
  return key.toUpperCase();
}

const IS_MAC = /Mac|iPhone|iPad/.test(navigator.userAgent);

/** Cmd+key (macOS) or Ctrl+key rendered as keycaps, matching `KeyboardInput.onShortcut`. */
export function shortcutKeycaps(key: string): HTMLElement {
  const span = el("span", "shortcut");
  span.append(el("kbd", "key", IS_MAC ? "⌘" : "Ctrl"), keycap(key));
  return span;
}
