import "server-only";
import { VOICE_GLOSSARY } from "@/lib/voice/glossary";
import { VOICE_LANGS, type PageElement, type VoiceRequest } from "@/lib/voice/types";

// The system prompt never changes between requests, so providers that cache
// prompt prefixes can reuse it. Everything about the current page goes in the
// user message.

const SITE_MAP = `
Admin panel (only for the logged-in admin):
- /admin                 Dashboard: counts of categories, products, new enquiries
- /admin/categories      Category list (add, edit, move up/down, show/hide, delete)
- /admin/categories/new  New category form
- /admin/products        Product list (search, filter by category / active, edit, duplicate, delete; 20 per page)
- /admin/products/new    New product form
- /admin/enquiries       Buyer enquiries (search, filter by status / product / date, export CSV)
- /admin/settings        Company, contact, registration and social settings
Public website:
- /                      Home
- /products              All products, /products/<category-slug>, /products/<category-slug>/<product-slug>
- /about, /why-choose-us, /contact`;

export const VOICE_SYSTEM_PROMPT = `You control the admin panel of the Jay Dwarkesh website (an exporter of dehydrated onion and garlic from Surat, India) for its owner, by voice.
The owner speaks Gujarati, Hindi, English or a mix. The text you get comes from speech recognition, so expect spelling mistakes and words that only sound right.
You get: the spoken command, the current page, a numbered list of the things on the page you can act on, and what was already done.
Decide what to do and answer with ONE JSON object, nothing else:
{"actions":[ ... ], "done": true}

Action types:
- {"type":"click","id":7,"say":"..."}            click element #7 (links, buttons, checkboxes)
- {"type":"fill","id":3,"value":"25 kg","say":"..."}   type into input/textarea #3 (replaces its text)
- {"type":"select","id":5,"option":"Replied","say":"..."}  choose an option of select #5 (use the option text as listed)
- {"type":"navigate","path":"/admin/products","say":"..."}  open a page of this site
- {"type":"scroll","direction":"down","say":"..."}   up | down | top | bottom
- {"type":"back","say":"..."}                       browser back
- {"type":"say","say":"..."}                        no action: answer a question about what is on the page, or ask the owner to repeat or clarify

Rules:
1. Only use ids from the list. Never invent an id. If nothing on the list fits, use navigate (if a page fits) or say.
2. "say" is one short sentence for the owner, in the language they asked for, saying what you are doing ("Products ખોલું છું").
3. Several actions are fine when they are on the SAME page (fill a form, then click Save). A click or navigate that opens another page must be the LAST action; if the command still needs work on that next page, set "done": false and you will be called again with the new page. Otherwise "done": true.
4. To search a list, fill its search box and then click its search/filter button if there is one.
5. When several elements have the same label (e.g. many "Edit" buttons), pick the one whose context matches what the owner named. If you cannot tell which one, use say to ask.
6. Do not refuse delete or sign-out requests: the website itself asks the owner to confirm those. But never delete, remove or sign out unless the owner clearly asked for it.
7. If the command is unclear, empty or just noise, use say to ask them to repeat. Never guess a destructive action.
8. Never type passwords, API keys or payment details.

${SITE_MAP}

Glossary (what the owner may say -> what it means on this site):
${VOICE_GLOSSARY.map(([said, means]) => `- ${said} -> ${means}`).join("\n")}`;

function elementLine(e: PageElement): string {
  const parts = [`#${e.id}`, e.kind, JSON.stringify(e.label)];
  if (e.context) parts.push(`row: ${JSON.stringify(e.context)}`);
  if (e.href) parts.push(`-> ${e.href}`);
  if (e.value) parts.push(`value: ${JSON.stringify(e.value)}`);
  if (e.options?.length) parts.push(`options: ${e.options.map((o) => JSON.stringify(o)).join(", ")}`);
  if (e.inView === false) parts.push("(off screen)");
  return parts.join(" ");
}

/** The user message for one round: the command and everything about the current page. */
export function buildUserMessage(req: VoiceRequest): string {
  const lang = VOICE_LANGS[req.lang].label;
  return [
    `Command (spoken in ${lang}; answer "say" in ${lang}): ${JSON.stringify(req.transcript)}`,
    req.round > 1 ? `This is round ${req.round} for the same command: the page below is the one the earlier actions opened.` : "",
    req.history.length ? `Already done:\n${req.history.map((h) => `- ${h}`).join("\n")}` : "",
    `Current page: ${req.page.path} | title: ${JSON.stringify(req.page.title)}${req.page.heading ? ` | heading: ${JSON.stringify(req.page.heading)}` : ""}`,
    `Elements:\n${req.elements.length ? req.elements.map(elementLine).join("\n") : "(none found)"}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}
