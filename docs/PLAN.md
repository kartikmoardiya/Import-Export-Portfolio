# Kruvix Exim website: plan

> **Note:** the original, full `docs/PLAN.md` (current site content, contact details and
> the complete feature list) was not in the repository when the project was scaffolded.
> Replace this file with the full plan. Until then, this stub records what is known.

## Business

Kruvix Exim exports dehydrated onion and garlic from Surat, Gujarat, India.

## Stack

- Next.js (App Router, TypeScript, `src/` directory), Tailwind CSS
- MongoDB Atlas with Mongoose
- Auth.js (NextAuth v5), Credentials provider, bcrypt password hashes
- Cloudinary for images
- Framer Motion for animations
- npm; deployed on Vercel

## Catalogue structure

- Parent category: Dehydrated Onion & Garlic
  - White Onion, Red Onion, Pink Onion, Toasted Onion, Fried Onion, Garlic

## Build steps

1. Setup, data models, admin auth (branch `feature/setup-admin-auth`)
2. Category and product admin forms with Cloudinary uploads
3. Final public design and remaining features (see the full plan)

## Site settings (to fill in)

Phone, WhatsApp, email, address, GST No., IEC No. are needed from the full plan.

## Git workflow

- `main`: tested code only, never committed to directly
- `development`: integration branch, created from `main`
- `feature/<name>`: one branch per feature, created from `development`
