import type { VoiceAction } from "@/lib/voice/types";

// Runs one action from the AI, on the elements found by the scan. Only our own
// code touches the page, and only elements that were in the scan.

type Router = { push: (href: string) => void; back: () => void };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Show the admin what is about to be used: scroll to it and ring it for a moment. */
async function highlight(el: HTMLElement) {
  el.scrollIntoView({ block: "center", behavior: "smooth" });
  const before = { outline: el.style.outline, offset: el.style.outlineOffset };
  el.style.outline = "3px solid #d97706";
  el.style.outlineOffset = "2px";
  await sleep(650);
  el.style.outline = before.outline;
  el.style.outlineOffset = before.offset;
}

/** React keeps its own copy of an input's value; the native setter plus events update both. */
function setNativeValue(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string) {
  const proto = Object.getPrototypeOf(el) as object;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

function pickOption(el: HTMLSelectElement, wanted: string): HTMLOptionElement | undefined {
  const w = wanted.trim().toLowerCase();
  const opts = Array.from(el.options);
  return (
    opts.find((o) => o.text.trim().toLowerCase() === w) ??
    opts.find((o) => o.value.toLowerCase() === w) ??
    opts.find((o) => o.text.trim().toLowerCase().includes(w))
  );
}

/**
 * Wait for a click or navigation to finish: the address changes, or the page
 * changes (a dialog opens, a list filters) and then stays still for a moment.
 */
export async function waitForSettle(beforeHref: string, maxMs = 5000) {
  const start = Date.now();
  let lastChange = 0;
  const obs = new MutationObserver(() => (lastChange = Date.now()));
  obs.observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true });
  try {
    while (Date.now() - start < maxMs) {
      await sleep(80);
      const quiet = lastChange > 0 && Date.now() - lastChange >= 350;
      if (quiet) return;
      // Nothing changed at all for a while: the click did nothing visible.
      if (lastChange === 0 && location.href === beforeHref && Date.now() - start >= 1200) return;
    }
  } finally {
    obs.disconnect();
  }
}

export type RunResult = { ok: true; did: string; pageMayChange: boolean } | { ok: false; error: string };

export async function runAction(action: VoiceAction, byId: Map<number, HTMLElement>, router: Router): Promise<RunResult> {
  switch (action.type) {
    case "say":
      return { ok: true, did: `answered: ${action.say}`, pageMayChange: false };
    case "navigate":
      router.push(action.path);
      return { ok: true, did: `opened ${action.path}`, pageMayChange: true };
    case "back":
      router.back();
      return { ok: true, did: "went back", pageMayChange: true };
    case "scroll": {
      const h = window.innerHeight * 0.8;
      if (action.direction === "top") window.scrollTo({ top: 0, behavior: "smooth" });
      else if (action.direction === "bottom") window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
      else window.scrollBy({ top: action.direction === "down" ? h : -h, behavior: "smooth" });
      await sleep(400);
      return { ok: true, did: `scrolled ${action.direction}`, pageMayChange: false };
    }
  }

  const el = byId.get(action.id);
  if (!el || !el.isConnected) return { ok: false, error: `element #${action.id} is not on the page any more` };
  const name = (el.getAttribute("aria-label") || el.innerText || el.getAttribute("placeholder") || "").trim().slice(0, 60);
  await highlight(el);

  if (action.type === "click") {
    el.focus({ preventScroll: true });
    el.click();
    return { ok: true, did: `clicked #${action.id} "${name}"`, pageMayChange: true };
  }
  if (action.type === "fill") {
    if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) || el.type === "password") {
      return { ok: false, error: `#${action.id} is not a text field` };
    }
    el.focus({ preventScroll: true });
    setNativeValue(el, action.value);
    return { ok: true, did: `typed "${action.value}" into #${action.id}`, pageMayChange: false };
  }
  // select
  if (!(el instanceof HTMLSelectElement)) return { ok: false, error: `#${action.id} is not a dropdown` };
  const option = pickOption(el, action.option);
  if (!option) return { ok: false, error: `"${action.option}" is not an option of #${action.id}` };
  setNativeValue(el, option.value);
  return { ok: true, did: `chose "${option.text.trim()}" in #${action.id}`, pageMayChange: true };
}
