/**
 * Runtime Chinese → English translator.
 *
 * The upstream UI hardcodes every label in Chinese (no i18n framework). Rather
 * than refactor ~2.6k strings across 90 components, we translate the rendered
 * DOM: text nodes and the common string attributes are looked up in a static
 * dictionary (zh-en.ts) and swapped on render + on mutation.
 *
 * Only exact matches are translated; unknown Chinese text passes through
 * unchanged, so nothing is ever lost. Dynamic/format strings are handled via
 * small regex rules (see RULES).
 */

import { ZH_EN } from "./zh-en";

export type Lang = "zh" | "en";

const CJK = /[\u4e00-\u9fff]/;

/** Interpolated patterns (zh with placeholders) → en template. */
const RULES: Array<[RegExp, string]> = [
  [/^共\s*(\d+)\s*条$/, "$1 total"],
  [/^第\s*(\d+)\s*页$/, "Page $1"],
  [/^第\s*(\d+)\s*\/\s*(\d+)\s*页$/, "Page $1 / $2"],
  [/^已选\s*(\d+)\s*项$/, "$1 selected"],
  [/^(\d+)\s*个\s*(\S+)$/, "$1 $2"],
  [/^已加载\s*(\d+)\s*条$/, "$1 loaded"],
  [/^(\d+)\s*秒前$/, "$1s ago"],
  [/^(\d+)\s*分钟前$/, "$1m ago"],
  [/^(\d+)\s*小时前$/, "$1h ago"],
  [/^(\d+)\s*天前$/, "$1d ago"],
  [/^耗时\s*([\d.]+)\s*s$/, "took $1s"],
  [/^共\s*(\d+)\s*个$/, "$1 items"],
  [/^版本\s*·\s*(.+)$/, "Version · $1"],
  [/^版本\s*·\s*$/, "Version · "],
  [/^版本$/, "Version"],
];

function lookup(text: string): string | null {
  // Fast path: exact dictionary hit.
  const exact = (ZH_EN as Record<string, string>)[text];
  if (exact !== undefined) return exact;
  // Trimmed lookup (padding around labels is common).
  const trimmed = text.trim();
  if (!trimmed) return null;
  const hit = (ZH_EN as Record<string, string>)[trimmed];
  if (hit !== undefined) return text.replace(trimmed, hit);
  for (const [re, to] of RULES) {
    if (re.test(trimmed)) return text.replace(trimmed, trimmed.replace(re, to));
  }
  return null;
}

/** Translate one text string. Returns the original when there is nothing to do. */
export function translateText(input: string): string {
  if (!input || !CJK.test(input)) return input;
  const r = lookup(input);
  return r ?? input;
}

const ATTRS = ["placeholder", "title", "aria-label", "alt", "label"];

function translateAttrs(el: Element): void {
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (v && CJK.test(v)) {
      const t = lookup(v);
      if (t !== null && t !== v) el.setAttribute(a, t);
    }
  }
}

function walk(node: Node): void {
  if (node.nodeType === Node.TEXT_NODE) {
    const t = (node as Text).nodeValue;
    if (t && CJK.test(t)) {
      const out = lookup(t);
      if (out !== null && out !== t) (node as Text).nodeValue = out;
    }
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  const el = node as Element;
  // Skip code/terraform blocks — those are user data, not UI.
  if (el.tagName === "CODE" || el.tagName === "PRE" || el.tagName === "SCRIPT") return;
  translateAttrs(el);
  for (let c = el.firstChild; c; c = c.nextSibling) walk(c);
}

/** Translate an entire subtree. Safe to call repeatedly (idempotent). */
export function translateTree(root: Node): void {
  walk(root);
}
