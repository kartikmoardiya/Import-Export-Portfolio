# Jay Dwarkesh: design proposal

Status: **proposal for Kartik to approve.** Nothing here is built yet. The build happens in Prompt 04 (pages) and Prompt 06 (animation pass).
Structure comes from [design-reference.md](design-reference.md): same easy buyer journey, clearly different look and feel.

## 1. Design idea in one line

**"Onion layers."** The site is built around the shape of the product itself: concentric rings, papery skins and warm gold. It feels like a premium food-ingredient brand, not a generic trade directory. Calm, light, and fast.

## 2. Same structure, different look

| Keep (easy to use) | Change (so we look different) |
|---|---|
| Header, menu, breadcrumb, floating WhatsApp | Sticky header that shrinks on scroll; products mega-menu with category tiles |
| Home: hero, categories, about, facts, products, enquiry | Hero with a clear headline and two buttons; category cards instead of text link lists; animated facts band |
| Category page lists products | Card grid with a form/size filter chip row and search |
| Product page: photo, spec table, enquiry | Sticky enquiry bar, tabbed details, spec table with copy button |
| Enquiry form with product pre-filled | One shared form, "enquiry list" for several products, thank-you animation |

## 3. Colour palette

Warm light theme with onion-skin plum as the anchor. Contrast values are for text on the stated background and meet WCAG AA.

| Role | Name | Hex | Use |
|---|---|---|---|
| Background | Garlic Cream | `#FBF7EF` | page background |
| Surface | Paper | `#FFFFFF` | cards, forms |
| Surface alt | Onion Skin | `#F2E8D5` | alternate bands, table stripes |
| Ink | Night Plum | `#1E1424` | body text (contrast about 16:1 on cream) |
| Muted text | Dusk | `#675A6E` | secondary text (about 6:1 on cream) |
| Primary | Plum | `#4A2257` | header, buttons, headings accents |
| Primary dark | Deep Plum | `#2F1239` | footer, hero dark variant, hover state |
| Accent | Saffron | `#E9A21B` | highlights, primary call-to-action on dark backgrounds, focus ring |
| Accent 2 | Red Onion | `#B3263E` | small badges, error text, red-onion tag |
| Accent 3 | Pink Onion | `#E58AA8` | pink-onion tag, decorative rings |
| Fresh | Leaf | `#2F6B4F` | success, "in stock" and certificate badges |
| Line | Hairline | `#E4D8C3` | borders, dividers |

Product tag colours: white onion `#EFE9DA`, red onion `#B3263E`, pink onion `#E58AA8`, toasted `#B9783A`, fried `#D9962B`, garlic `#E8E0C8`.
Rule: Saffron is never used for text on cream (low contrast); use Plum there. Saffron buttons carry Night Plum text.

## 4. Fonts (Google Fonts, via `next/font`, self-hosted, no extra request to Google at runtime)

- **Headings: Fraunces** (variable serif, weights 600-700). Warm and food-friendly, distinctive without being fussy.
- **Body and UI: Manrope** (variable, 400-700). Clean and very readable at small sizes, good number shapes for spec tables.
- **Numbers in spec tables and counters:** Manrope with tabular figures (`font-variant-numeric: tabular-nums`).
- Load only the Latin subset and the weights used, `display: swap`. Roughly two font files in total.

## 5. Hero idea: "peeling onion"

- Left: headline and sub-line, e.g. "Dehydrated onion and garlic, packed for export" (final wording to be written by Kartik/Claude after company details are confirmed), with two buttons: **Send enquiry** (Saffron) and **View products** (outline).
- Right: a large **SVG onion cross-section** made of 7-9 concentric rings in plum, pink and cream. On load the rings scale in one after another. While the visitor scrolls the first screen, rings drift apart slowly (parallax), as if the layers peel.
- Floating **ingredient chips** around the onion (Flakes, Granules, Powder, Garlic) bob gently and link to the matching category.
- Behind it, a faint paper grain texture (tiny tiled image, under 5 KB) on Garlic Cream.
- **Why this works on mobile:** it is pure SVG and CSS transforms (no video, no large photo), so first paint stays fast. On small screens the onion sits above the headline and uses fewer rings.
- Real product photos replace nothing here; they appear in the product cards and category tiles.

## 6. Product card style: "spec tag card"

- Rounded 20 px card on white, 1 px Hairline border, soft warm shadow.
- Top: image area on a **tinted background matching the onion type** (cream for white onion, rose for red, blush for pink, caramel for toasted, gold for fried). While no photos exist, this area shows a clean ring icon.
- A **form chip** top-left (Kibbled, Minced, Powder ...) and a **size chip** top-right (shows the size or mesh once filled in).
- Body: product name (Fraunces), one-line description, three key facts as small icon + value pairs (shelf life, packing, origin).
- Footer: **Enquire** button and a small "add to enquiry list" plus icon.
- **Hover (desktop):** card lifts 6 px, image zooms 1.06 and tilts slightly, the Enquire button slides up. **Touch:** a press state only, no hover effects.

## 7. Other components worth defining now

- **Category tile:** large colour block with a ring pattern, category name, product count, arrow.
- **Spec table:** striped rows in Onion Skin, sticky first column on mobile, "copy specs" and "download spec sheet" actions.
- **Trust strip:** certificate and port badges (only shown when the data exists in site settings).
- **Sticky mobile bar** on product pages: WhatsApp and Enquire, two buttons, always reachable by thumb.
- **Floating WhatsApp** on desktop: small round button, bottom right, pulses once on first load only.

## 8. Animations (Framer Motion)

All motion uses `transform` and `opacity` only (no layout-shifting properties). Durations 0.3-0.7 s, one shared easing (`[0.22, 1, 0.36, 1]`).

| # | Animation | Where | How |
|---|---|---|---|
| 1 | **Scroll reveal** | every section, cards, headings | `whileInView` with `viewport={{ once: true, margin: "-80px" }}`; fade + 24 px rise; grids stagger children by 60 ms (cap at 8 items) |
| 2 | **Hero animation** | home | rings scale in with stagger on load; `useScroll` + `useTransform` drifts rings apart for 0 to 40 percent of the first viewport; chips float with a slow looping `animate` |
| 3 | **Card hover** | product and category cards | `whileHover` lift and image zoom, `whileTap` press; hover only when `(hover: hover)` matches |
| 4 | **Animated counters** | facts band (years, countries, ports, pack sizes) | `useInView` triggers `animate(0, target)` over 1.6 s; values come from site settings; **a counter is hidden until its real value exists** (no invented numbers) |
| 5 | **Page transitions** | all routes | an App Router `template.tsx` that fades and slides the new page in (about 0.35 s). Exit animations are skipped on purpose because they are fragile with the App Router and slow down navigation |
| 6 | **Smooth scroll** | whole site | **Lenis** with `lerp` about 0.1, started in one client component; anchor links use `lenis.scrollTo`; Lenis is stopped while modals or the mobile menu are open |
| 7 | **Header** | all pages | shrinks and gains a shadow after 40 px of scroll (`useScroll`); mega-menu panel fades and slides 8 px |
| 8 | **Form feedback** | enquiry form | field focus ring, submit button spinner, then a tick drawn with `pathLength` on success |
| 9 | **Enquiry list** | product pages | small badge in the header bounces when an item is added |
| 10 | **Filter chips and grid** | category page | `layout` animation on the grid when filtering (limited to the visible cards) |

## 9. Performance on mobile

- Server components by default; only the animated pieces are client components. Import Framer Motion through its slim `LazyMotion` + `domAnimation` + `m` components to keep the bundle small.
- Lenis loaded only on devices with a fine pointer or after first interaction; mobile browsers already scroll smoothly, so on touch devices we may skip it (decision below).
- Hero is SVG, no video. Product images through Cloudinary with automatic format and width (`f_auto,q_auto,w_*`) and `next/image` with `sizes`; the first screen's image uses `priority`, the rest are lazy.
- Fonts self-hosted through `next/font`, two families only.
- No animation on first paint that delays the largest contentful element. Hero text is visible immediately; only decoration animates.
- Targets to check in Prompt 08: Lighthouse mobile performance 90 or more, LCP under 2.5 s, CLS under 0.1.

## 10. Reduced motion and accessibility

- Wrap the app in `<MotionConfig reducedMotion="user">`. With the OS setting on, Framer Motion drops transform and layout animation and keeps simple fades only.
- Lenis is **not started** when `prefers-reduced-motion: reduce` matches; native scroll is used.
- Counters show their final value at once; the hero rings render in their end state; floating chips stay still; no parallax.
- Hover is never the only way to reach something (touch and keyboard get the same actions). All animated elements keep visible focus rings (Saffron, 3 px).
- Colour is never the only signal (tags have text). Minimum touch target 44 px.

## 11. Page-by-page notes

- **Home:** hero, trust strip, category tiles, "featured products" row, process timeline (sourcing, drying, grading, packing, shipping), animated facts, about teaser, quick enquiry, footer.
- **Products:** category tiles first, then per-category sections; filter chips and search.
- **Category:** intro, filter chips, card grid.
- **Product:** gallery, key facts, sticky enquiry bar, tabs (Specifications, Packing and shipping, Description), related products, enquiry form.
- **About:** story, process, certificates, markets served (only confirmed data).
- **Contact:** details, map link, form, WhatsApp.

## 12. Open design decisions (for Kartik)

1. Show prices or "Request price"? (The reference shows a price range. Recommended: **request price**, since export prices change with volume and season.)
2. Is Plum + Saffron right, or would a green or red lead be closer to the brand? A logo colour would settle this.
3. Skip Lenis on touch devices (faster, native feel) or keep it everywhere? Recommended: desktop only.
4. Languages: English only at launch (recommended), or add Hindi/Arabic later?
5. Placeholder visuals until real photos arrive: ring icons on tinted backgrounds (recommended), or neutral stock?
