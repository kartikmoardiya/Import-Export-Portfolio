# Design reference: structure study of a B2B onion/garlic catalog site

**Purpose:** learn the *structure* of a working B2B dehydrated onion and garlic catalog, so the Jay Dwarkesh site has an easy, familiar flow for buyers.
**Source:** the public pages of kruvixexim.in (another company's site). Pages studied: Home, Products, one category page (white onion), one product page (white onion powder), About Us, Contact Us.
**Method:** each page was loaded in a Chrome window with remote debugging and read with REA (`list-browser-targets`, `inspect-web-page --include-accessibility-text`), navigating the same tab. Only public pages were opened. No form was submitted and nothing was logged into.
**Rule:** this file describes patterns in our own words. It holds no text, images, logo, contact details or CSS from that site. The only things carried over are generic spec-field names (size, grade, shelf life ...), which are industry-standard labels.

---

## 1. Site-wide frame (every page)

| Part | What it does |
|---|---|
| Top strip | One thin line above the header with the company e-mail and tax number on the left. A "send e-mail" button sits on the right. |
| Header | Logo on the left, main menu on the right: Home, About, Products, and a "More" drop-down. **Not sticky:** the layout probe found only the pop-up form and the WhatsApp button fixed in place, so the header scrolls away with the page. |
| Products mega-menu | The Products menu item holds a drop-down panel (its links are in the page markup; hover behaviour was not tested). Each group is a category with its first 4-5 products and a "View all" link, which gives a two-click route to a product. |
| Breadcrumb | Home > Products > Category > Product. Appears on every inner page, directly under the header. |
| Footer | Product category links, general links (Home, About, Products, Testimonials, Contact, Sitemap, RSS), a language switcher (4 languages, translate widget), copyright, "developed by" credit and a marketplace trust badge. |
| Floating buttons | A **WhatsApp button** fixed to the bottom corner on every page. On the home page a **"submit your requirement" pop-up form** is also fixed to the bottom of the viewport. On product pages the floating WhatsApp is the only floating item. |
| Page weight | Heavy: the home page has about 64 images and 4 forms; the product page about 34 images. Carousels and tables are built from old-style markup. |

**Takeaways for us:** make the header sticky (the reference does not), keep the two-click mega-menu, the breadcrumb and the floating WhatsApp. Drop the language widget, the "developed by" credit and the marketplace badge. Make the footer lighter.

---

## 2. Home page

Sections, top to bottom:

1. **Hero strip.** Five product tiles (one per powder type) in a horizontal slider. Each tile is a photo with the product name. There is no headline text block or call-to-action inside the hero. The page's main title (H1) is a long product phrase, which is an SEO habit more than a design choice.
2. **Product range intro.** A short heading and one paragraph describing the range.
3. **Category link blocks.** Six blocks, one per category. Each block shows the category name and its first four products as a text-link list. A "view all" link closes each block.
4. **About block.** A heading, one paragraph and a "view more" link to the About page.
5. **"Glimpse of the company" facts.** Six label/value pairs in a grid: business type, staff count, year started, markets, owner name, turnover. This is a small trust block.
6. **Full product grid.** The heading repeats, then about 34 product cards with an "Enquiry Now" button each. The grid mixes slider and list markup; exact column counts were not measured.
7. **Contact block.** Name, address, phone and e-mail in plain text.
8. **Quick enquiry form.** Seven fields (see section 7).
9. **Footer.** As in section 1.

**Layout pattern:** full-width stacked bands. Inside each band the content is a centred container. Cards use 3-4 columns on desktop and fewer on small screens. One slider (hero) and one carousel-style product row.

**Gaps to fix:** no clear primary call-to-action in the hero, no certificates or export information, no customer logos, and the home page repeats the same product list three times (link blocks, grid, footer).

---

## 3. Products page (all categories)

1. Page title and breadcrumb.
2. One **band per category**: category name as a heading, a "View all" link, then a row of small product tiles (photo, name, "View more" label). Tiles show 4-8 products; the full list is on the category page.
3. Bands appear in a fixed order: white, red, pink, toasted, fried onion, then garlic.

**Layout pattern:** vertical list of category bands, each with a 4-column tile row. No filters, no search, no sorting.

**Our improvement:** add a category filter chip row and a search box; keep the band-per-category idea as the default view.

---

## 4. Category page

1. Breadcrumb and category title.
2. A short intro line naming the category.
3. **Vertical product list.** Each product is a wide row, not a small card:
   - Left: product photo with a "hover to zoom" magnifier.
   - Right: product name, a minimum-order line, two buttons ("Get best price", "Request a call") and a **short spec table** of about eight rows (business type, growing type, shelf life, size, type, feature, application, colour) with a "click to view more" link.
   - A short description paragraph under the table.
4. No pagination controls were seen in the page outline; the list appears to be one long page.

**Layout pattern:** two-column rows (image left, data right), one row per product. Long page for a category with many products.

**Our improvement:** use a card grid (2-4 columns) for scanning, with the spec table moved to the product page and only 3 key facts on each card.

---

## 5. Product page

Sections in order:

1. Breadcrumb.
2. **Top block, two columns.** Left: large product photo (zoom on hover). Right: product name, a price-per-kilo range, a minimum-order line, a **quantity input with unit selector**, a "get best price" button, then a short spec table (business type, shelf life, grade, form) and a "click to view more" link.
3. Two secondary buttons: "request a call" and "send enquiry".
4. **Product details block.** A second, fuller list of fields (grade standard, colour, application, form, mesh size, etc.) followed by one description paragraph.
5. **"Yes, I am interested" link** that opens or jumps to the enquiry form.
6. **Inline enquiry form** headed with the product name: name, e-mail, mobile with country code, estimated quantity with unit, purpose (reselling or end use), free-text details with a pre-filled sentence, and a send button.
7. **"Explore more products" carousel.** A 4-up slider with previous/next arrows and a "get best quote" button on every tile. It loops through about 12 related products.
8. Footer and floating WhatsApp.

**Layout pattern:** classic two-column product hero, details below, form below that, carousel last.

**Notes:** the page shows a price range and MOQ openly. We should decide if we show prices (see questions in the proposal). The enquiry form sits low on the page, so buyers must scroll; our version will have a sticky enquiry bar.

---

## 6. About page

1. Breadcrumb and title.
2. **Five short paragraphs** about the company, product range, quality control, service and long-term relationships.
3. **Export and packing standards**: a short checklist of four points (export cartons, batch identification and traceability, bulk shipment readiness, made in India).
4. **Company facts table**: nature of business, staff, year started, markets, owner, turnover, legal form.
5. **"Explore our range" strip**: a slider of product tiles with a "view all" link.
6. Footer.

**Layout pattern:** one text column on the left, facts table below, a product slider at the end. No photos of the factory, team or certificates.

**Our improvement:** add a process timeline (sourcing, dehydration, grading, packing, shipping), certificate badges and a "markets we ship to" strip, all filled only with confirmed data.

---

## 7. Contact page and the enquiry flow

**Contact page sections:** breadcrumb, contact details block (person, address, phone, e-mail, website, marketplace profile links, a 360-degree map tour link), then a five-field enquiry form, then the footer.

**Enquiry entry points (there are five):**

| Where | Form | Fields |
|---|---|---|
| Header "send e-mail" button | Link in the header; its target was not followed (no click was made) | not recorded |
| Home page, bottom pop-up (fixed) | "Submit your requirement" | Product name, requirement detail, name, e-mail, country, ISD code, mobile |
| Home page "quick enquiry" band | Short form | Product looked for, name, e-mail, country, ISD, phone, message |
| Product page | Inline form | Name, e-mail, mobile, estimated quantity + unit, purpose (reselling / end use), requirement details |
| Contact page | Five-field form | Product looked for, name, e-mail, mobile, enquiry details |
| Floating WhatsApp button | Opens a WhatsApp chat (not clicked) | none |

**How the flow works:**
- Every product card and product page button leads to the same kind of enquiry form, with the product name filled in.
- Quantity and purpose are asked only on the product page, which helps the seller qualify the lead.
- The forms are routed through the host marketplace, so enquiries are not in the owner's own database. (We fix this: our own DB + e-mail.)
- A visitor can enquire without an account; there is no cart.

**What we keep:** product name pre-filled, quantity + unit, purpose (reselling / end use), country, WhatsApp as an alternative.
**What we change:** one shared enquiry form component, a "my enquiry list" so a buyer can ask about several products at once, spam protection, and a thank-you state with expected reply time.

---

## 8. Spec fields the reference products use

Product cards and tables across the site use these labels. Our spec table must be able to hold all of them.

| Field | Type of value | Used by | Notes for our template |
|---|---|---|---|
| Size / particle size | range in mm (e.g. "x-y mm") | kibbled, chopped, minced, granules | key field; also used in the product name |
| Mesh size | mesh range | granules, powder | powders and fine granules |
| Form / style | text (flakes, minced, powder ...) | all | maps to our "form" filter |
| Type | text | all | free text |
| Grade / quality available | text (A grade, ...) | most | |
| Grade standard | text (food grade) | powders | |
| Colour | text | all | white / red / pink / golden brown |
| Shelf life | months range | all | usually 12-24 months |
| Moisture content | percent | some | key buyer spec |
| Purity | percent | powders | |
| Packaging type | text (vacuum bag, plastic bag, carton) | most | combine with pack sizes |
| Storage | text | some | |
| Cultivation type | text (natural) | most | |
| Country of origin | text | some | |
| Application / usage | text | all | |
| Feature / speciality | text | most | |
| Material, texture, processing type | text | a few | optional |
| Minimum order quantity | number + unit | all | shown beside price |
| Price per unit | number range + unit | all | shown by reference site; decision needed |
| Business type | text (manufacturer, supplier) | all | company-level, not product-level |

**Extra fields we add (not on the reference site):** ash content, total plate count and other microbiology limits, allergen note, gluten-free flag (for fried onion), HS code, ports, certificates, pack sizes in kg. These are what overseas buyers typically look for.
