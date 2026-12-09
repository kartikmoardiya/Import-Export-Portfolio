import { DANGER_LABEL, type PageElement } from "@/lib/voice/types";

// Reads the page the way a person sees it: every visible link, button and form
// field, numbered, with the words a person would use for it. The numbers are
// what the AI answers with; the map turns them back into elements.

const SELECTOR = [
  "a[href]",
  "button",
  "input:not([type=hidden]):not([type=password])",
  "textarea",
  "select",
  "summary",
  "[role=button]",
  "[role=link]",
  "[role=checkbox]",
  "[role=switch]",
  "[role=tab]",
  "[role=menuitem]",
].join(",");

const MAX_ELEMENTS = 250;

export type PageScan = {
  page: { path: string; title: string; heading?: string };
  elements: PageElement[];
  byId: Map<number, HTMLElement>;
};

const clean = (s: string | null | undefined, max = 120) => (s ?? "").replace(/\s+/g, " ").trim().slice(0, max);

function isVisible(el: HTMLElement): boolean {
  if (!el.getClientRects().length) return false;
  const style = getComputedStyle(el);
  return style.visibility !== "hidden" && style.display !== "none";
}

function isDisabled(el: HTMLElement): boolean {
  return el.matches(":disabled") || el.getAttribute("aria-disabled") === "true";
}

function kindOf(el: HTMLElement): PageElement["kind"] {
  if (el instanceof HTMLSelectElement) return "select";
  if (el instanceof HTMLTextAreaElement) return "textarea";
  if (el instanceof HTMLInputElement) {
    if (el.type === "checkbox" || el.type === "radio") return "checkbox";
    if (["button", "submit", "reset", "image"].includes(el.type)) return "button";
    return "input";
  }
  const role = el.getAttribute("role");
  if (role === "checkbox" || role === "switch") return "checkbox";
  if (el instanceof HTMLAnchorElement || role === "link") return "link";
  return "button";
}

function labelOf(el: HTMLElement): string {
  const own = el.getAttribute("data-voice") || el.getAttribute("aria-label");
  if (own) return clean(own);
  const labelledBy = el.getAttribute("aria-labelledby");
  if (labelledBy) {
    const text = labelledBy
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent ?? "")
      .join(" ");
    if (clean(text)) return clean(text);
  }
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
    const fromLabel = Array.from(el.labels ?? [])
      .map((l) => l.textContent)
      .join(" ");
    if (clean(fromLabel)) return clean(fromLabel);
    if (el instanceof HTMLInputElement && ["button", "submit", "reset"].includes(el.type) && el.value) return clean(el.value);
    const hint = ("placeholder" in el ? el.placeholder : "") || el.title || el.name;
    if (clean(hint)) return clean(hint);
  }
  const text = clean(el.innerText || el.textContent);
  if (text) return text;
  const img = el.querySelector("img[alt]");
  return clean(el.title || img?.getAttribute("alt") || "");
}

function contextOf(el: HTMLElement, label: string): string | undefined {
  const marked = el.closest<HTMLElement>("[data-voice-context]");
  if (marked) return clean(marked.getAttribute("data-voice-context")) || undefined;
  const row = el.closest("tr");
  if (!row || row.closest("thead")) return undefined;
  const text = clean((row as HTMLElement).innerText, 160);
  // The row text without the element's own words, so "Edit" rows read as the product.
  const rest = clean(text.replace(label, " "));
  return rest || undefined;
}

function valueOf(el: HTMLElement): string | undefined {
  if (el instanceof HTMLSelectElement) return clean(el.selectedOptions[0]?.textContent) || undefined;
  if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) return el.checked ? "checked" : "not checked";
  if (el.getAttribute("aria-checked")) return el.getAttribute("aria-checked") === "true" ? "checked" : "not checked";
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return clean(el.value, 200) || undefined;
  return undefined;
}

function hrefOf(el: HTMLElement): string | undefined {
  if (!(el instanceof HTMLAnchorElement)) return undefined;
  try {
    const url = new URL(el.href, location.href);
    return url.origin === location.origin ? url.pathname + url.search : url.href;
  } catch {
    return undefined;
  }
}

function inView(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  return r.bottom > 0 && r.right > 0 && r.top < window.innerHeight && r.left < window.innerWidth;
}

function isDanger(el: HTMLElement, label: string): boolean {
  if (el.hasAttribute("data-voice-danger")) return true;
  // Delete buttons in a list only open the site's own "are you sure?" dialog;
  // the button INSIDE that dialog is the one that really deletes.
  if (/\b(sign ?out|log ?out)\b/i.test(label)) return true;
  return Boolean(el.closest("[role=alertdialog]")) && DANGER_LABEL.test(label);
}

/** Scan the page. When a modal dialog is open, only the dialog counts, as for a person. */
export function scanPage(): PageScan {
  const dialogs = Array.from(document.querySelectorAll<HTMLElement>("[aria-modal=true]")).filter(isVisible);
  const root: ParentNode = dialogs.at(-1) ?? document;

  const elements: PageElement[] = [];
  const byId = new Map<number, HTMLElement>();
  for (const el of Array.from(root.querySelectorAll<HTMLElement>(SELECTOR))) {
    if (elements.length >= MAX_ELEMENTS) break;
    if (el.closest("[data-voice-ignore]") || !isVisible(el) || isDisabled(el)) continue;
    const label = labelOf(el);
    const kind = kindOf(el);
    if (!label && kind !== "input" && kind !== "textarea") continue;
    const id = elements.length + 1;
    byId.set(id, el);
    elements.push({
      id,
      kind,
      label: label || "(no label)",
      context: contextOf(el, label),
      href: hrefOf(el),
      value: valueOf(el),
      options:
        el instanceof HTMLSelectElement
          ? Array.from(el.options)
              .slice(0, 40)
              .map((o) => clean(o.textContent, 100))
          : undefined,
      inView: inView(el),
      danger: isDanger(el, label) || undefined,
    });
  }

  const heading = clean(document.querySelector("main h1, h1")?.textContent) || undefined;
  return {
    page: { path: location.pathname + location.search, title: clean(document.title, 200), heading },
    elements,
    byId,
  };
}
