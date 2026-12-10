// Tiny DOM helper. Text is always set as text nodes, never as HTML, so file contents cannot inject markup.
export type Child = Node | string | number | null | undefined | false | Child[];

/** Replaces the children of `el`; nested arrays are flattened, null/undefined/false skipped. */
export function fill<T extends Element>(el: T, ...children: Child[]): T {
  const nodes = (children as unknown[]).flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false);
  el.replaceChildren(...nodes.map((c) => (typeof c === "object" ? (c as Node) : String(c))));
  return el;
}

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | boolean | ((e: Event) => void)> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (typeof v === "function") el.addEventListener(k.replace(/^on/, ""), v);
    else if (v === true) el.setAttribute(k, "");
    else if (v !== false) el.setAttribute(k, v);
  }
  return fill(el, ...children);
}

export const fmt = (n: number, digits = 0) => n.toLocaleString("de-DE", { minimumFractionDigits: digits, maximumFractionDigits: digits });
