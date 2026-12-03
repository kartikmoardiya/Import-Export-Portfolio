# Jay Dwarkesh website: plan and status

> Site name: **Jay Dwarkesh**. "Kruvix" was only a demo name. kruvixexim.in is used as a *reference* for structure and layout.

Owner: Kartik · Started: 29 Nov 2026 · Put this file in the repo as `docs/PLAN.md` and keep it updated.

## 1. Reference site: kruvixexim.in

The site is a hosted template from Weblink.In / ExportersIndia (pages end in `.htm`, images on the `wlimg.com` CDN). It is not our own code, so we cannot edit or export it directly.

**Pages:** Home, About Us, Products, Why Choose Kruvix Exim, Contact Us, Testimonials, Sitemap, RSS feed, one enquiry form.

**Products:** one product line (dehydrated onion and garlic), split into 6 sub-categories with 34 products:

| Sub-category | Products |
|---|---|
| Dehydrated White Onion | 11 (kibbled, chopped 3-5mm, minced 2-4mm and 1-3mm, granules 1-2mm, 0.5-1mm, 0.3-0.8mm, 0.2-0.5mm, 40-80 mesh, 80-100 mesh, powder) |
| Dehydrated Red Onion | 5 (kibbled, chopped, minced, granules, powder) |
| Dehydrated Pink Onion | 5 (granules, minced, chopped, kibble flakes, powder) |
| Toasted Onion | 5 (granule, minced, chopped, kibbled, powder) |
| Fried Onion | 4 (crispy flakes, dehydrated fried, fresh coated, gluten free) |
| Dehydrated Garlic | 4 (minced, chopped, kibbled flakes, powder) |

Each product has a photo, a short spec list (size, grade, shelf life, packaging, colour, moisture, purity, origin) and an "Enquiry Now" button.

**Homepage sections:** header with email and GST no., product slider, category cards, About, "Glimpse of our company" facts, full product grid, testimonials, contact info, quick enquiry, footer with map link and trust badge, floating WhatsApp button.

**Contact data on reference site:** belongs to the other company. Not stored here and never used.

**Other:** language links (English, French, German, Hindi), Open Graph tags, Google Maps 360 link.

### Use from the reference site
kruvixexim.in belongs to another company. We use it only as a reference for page structure, section order and the type of products in this market. We do **not** copy its text, photos, logo, contact details or exact design. All text is written fresh for Jay Dwarkesh, and product photos must be Jay Dwarkesh's own (or licensed stock).

### Improve
- Admin panel so categories and products can be added without the developer.
- Enquiries saved in our own database and emailed to us, not routed through ExportersIndia.
- Faster pages, better SEO (proper product schema, sitemap.xml), mobile first.
- Export trust signals: IEC, APEDA, FSSAI, Spices Board, packaging and MOQ, ports (Mundra / Nhava Sheva). The current site shows none of these and says "Market covered: India".

## 2. Stack (agreed 29 Nov)

| Part | Choice | Why | Cost |
|---|---|---|---|
| Website + admin | Next.js (App Router, TypeScript, Tailwind) | One codebase for public site and admin, fast, good SEO | Free |
| Animations | Framer Motion (+ Lenis smooth scroll) | Animated, attractive site, not basic | Free |
| Database | MongoDB Atlas (free M0 cluster) + Mongoose | Kartik's choice | Free tier |
| Admin login | Auth.js (NextAuth) with email + password, hashed with bcrypt | No public signup, admin only | Free |
| Product images | Cloudinary (free tier) | MongoDB is not good for storing images; Cloudinary resizes and serves them fast | Free tier |
| Hosting | Vercel free tier | Auto deploy from GitHub | Free to start |
| Enquiry email | Resend (or Gmail SMTP) | Sends each enquiry to Jay Dwarkesh email (pending) | Free tier |
| Code | GitHub repo | Version history, Vercel deploys from it | Free |
| Domain | Launch on free `*.vercel.app` URL first | New Jay Dwarkesh domain to be discussed later | Later |

Nothing here costs money at the start. Anything paid, and any domain step, will be asked first.

## 3. Admin panel features

- Login (only admin users; no public signup).
- **Categories:** add, edit, delete, reorder, show/hide. Fields: name, URL slug (auto), description, image, parent category (so "Onion > White Onion" works), sort order.
- **Products:** add, edit, delete, show/hide, reorder. Fields: category, name, slug (auto), short description, full description, spec table (any key/value rows, e.g. Size = 1-3 mm), multiple images, featured on homepage (yes/no), SEO title and description.
- **Enquiries:** list of all enquiries (name, company, country, email, phone, product, quantity, message, date), status (new / replied / closed), export to CSV.
- **Site settings:** phone, WhatsApp, email, address, GST, IEC, social links, homepage banner text.
- Delete asks for confirmation. Deleting a category with products is blocked until products are moved.

## 4. Public site pages

Home, About, Products (all categories), Category page (products in it), Product page (photos, spec table, enquiry form, WhatsApp button), Why Choose Us, Contact (form + map), sitemap.xml, robots.txt.

## 5. Build phases (prompt numbers)

1. Prompt 01: setup, database, admin login. **Done 29 Nov** (`feature/setup-admin-auth`, commit 286f358).
2. Prompt 02: REA structure study of the reference site, own design proposal, product list draft.
3. Prompt 03: admin categories and products CRUD with image upload, settings page.
4. Prompt 04: public pages (home, products, category, product, about, contact).
5. Prompt 05: enquiry form, email, admin enquiry list.
6. Prompt 06: animated design pass (Framer Motion, Lenis).
7. Load real products and photos.
8. SEO, speed, mobile testing.
9. Deploy to Vercel test URL, Kartik reviews.
10. Domain: buy a Jay Dwarkesh domain (discuss later, needs Kartik's go ahead).

## 6. Git branch workflow

- `main`: only tested, final code. This is what goes live.
- `development`: created from `main`. Finished features are merged here and tested together.
- `feature/<name>`: one branch per feature (example: `feature/admin-categories`), created from `development`, merged back into `development` when done.
- `development` is merged into `main` only after final testing and Kartik's OK.
- Vercel: `main` = live site, `development` = test (preview) URL.
- Never commit directly to `main`.

## 7. Decisions

| Date | Decision | By |
|---|---|---|
| 30 Nov | No prices shown, "Request price" button | Kartik |
| 30 Nov | Palette plum + saffron (from design proposal) until logo is ready | Kartik |
| 30 Nov | Lenis smooth scroll on desktop only | Kartik |
| 30 Nov | English only at launch, Arabic later | Kartik |
| 30 Nov | Ring icon placeholders until real photos | Kartik |
| 30 Nov | Generic product names; size in specs and SEO title | Kartik |
| 30 Nov | Fried onion: 3 products for now | Kartik |
| 30 Nov | Merge feature/setup-admin-auth into development after Atlas login test | Kartik |
| 29 Nov | Site name is Jay Dwarkesh; Kruvix was a demo name | Kartik |
| 29 Nov | Claude keeps the tracker Tasks sheet updated without being asked | Kartik |
| 29 Nov | Discuss in Gujarati, all prompts in English | Kartik |
| 29 Nov | Kartik runs prompts in Claude Code and shares output; Claude reviews and gives next prompt | Kartik |
| 29 Nov | Git: main, development, one feature branch per feature; development to main only after final testing | Kartik |
| 29 Nov | Stack: Next.js + MongoDB Atlas + Cloudinary + Vercel free tier | Kartik |
| 29 Nov | Design: copy current layout with REA, then improve; site must be animated and attractive | Kartik |
| 29 Nov | Domain login is with Weblink.In; launch on vercel.app URL first, domain later | Kartik |

## 8. Open questions for Kartik

See the "Questions" sheet in `jay-dwarkesh-tracker.xlsx`.

## 9. Status

**Done:** plan, tracker, Prompt 01 (setup + admin login, tested on local MongoDB), rename to Jay Dwarkesh, docs added.
**Done:** Prompt 03 (admin catalog), Prompt 04 (public pages).
**Done on `feature/enquiries` (3 Dec, not merged):** Prompt 05: enquiry form, email through Resend, admin enquiry list, CSV export, and the product fields MOQ, pack sizes and packaging.
**Next:** merge the feature branches into development (it still holds only Prompt 01), set `ENQUIRY_TO_EMAIL`, then Prompt 06.
