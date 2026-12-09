# Jay Dwarkesh website

Website and admin panel for Jay Dwarkesh, an exporter of dehydrated onion and garlic from Surat, India.
The full plan is in [docs/PLAN.md](docs/PLAN.md).

**Stack:** Next.js 16 (App Router, TypeScript, `src/`), Tailwind CSS 4, MongoDB Atlas + Mongoose,
Auth.js v5 (Credentials + bcrypt), Cloudinary, Framer Motion. Package manager: npm. Hosting: Vercel.

## 1. Create the free accounts

### MongoDB Atlas (database)

1. Sign up at <https://www.mongodb.com/cloud/atlas/register> and create a **free M0 cluster**.
2. **Database Access** → *Add New Database User*: choose a username and a strong password
   (role: *Read and write to any database*).
3. **Network Access** → *Add IP Address*: add your current IP for local work. For Vercel, add
   `0.0.0.0/0` (Vercel has no fixed IPs), and rely on the strong database password.
4. **Database** → *Connect* → *Drivers*: copy the connection string. Replace `<password>` and add a
   database name before the `?`, for example:
   `mongodb+srv://jaydwarkesh:YOUR_PASSWORD@cluster0.xxxxx.mongodb.net/jay-dwarkesh?retryWrites=true&w=majority`

### Cloudinary (images)

1. Sign up at <https://cloudinary.com/users/register_free> (free plan).
2. Open **Dashboard** (or *Settings → API Keys*) and copy the **Cloud name**, **API Key** and **API Secret**.

## 2. Fill in `.env.local`

```bash
cp .env.local.example .env.local      # Windows PowerShell: Copy-Item .env.local.example .env.local
```

Open `.env.local` and fill in:

| Variable | Value |
| --- | --- |
| `MONGODB_URI` | Atlas connection string from step 1 |
| `AUTH_SECRET` | Run `npx auth secret` (or `openssl rand -base64 32`) and paste the value |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret (used on the server only) |

`.env.local` is ignored by git. Never commit it.

## 3. Install, seed, create an admin, run

```bash
npm install
npm run seed
npm run create-admin -- you@example.com "a-strong-password-of-10+-chars" "Your Name"
npm run dev
```

- `npm run seed` creates the category **Dehydrated Onion & Garlic** with 6 sub-categories (White Onion,
  Red Onion, Pink Onion, Toasted Onion, Fried Onion, Garlic), 2 sample White Onion products and the
  site settings. It is safe to run again: records are upserted by slug. Site settings are only written
  the first time, so later edits are never overwritten. **Before the first seed, put the real contact
  details in `SITE_SETTINGS` at the top of [scripts/seed.ts](scripts/seed.ts).**
- `npm run create-admin -- <email> <password> [name]` creates the admin, or resets the password of an
  existing one. There is no sign-up page.
- `npm run dev` starts the site on <http://localhost:3000>. The home page lists the seeded categories.
  The admin panel is at <http://localhost:3000/admin> (login at `/admin/login`).

Other commands: `npm run build`, `npm run start`, `npm run lint`, `npm run typecheck`.

## How admin security works

- `src/proxy.ts` (Next.js 16's name for `middleware.ts`) redirects every `/admin/*` request without a
  session to `/admin/login`, and answers `/api/admin/*` with `401`.
- Every admin page and server action also calls `requireAdmin()`, and every admin API route calls
  `requireAdminApi()` (both in `src/lib/auth-guard.ts`). Do not rely on the proxy alone.
- Failed logins are rate limited: after 5 failures in 15 minutes for the same email or IP, login is
  blocked for that window. Each failure also waits 1 second. Counters are stored in MongoDB
  (`loginattempts` collection, auto-expiring), so the limit holds across Vercel serverless instances.
- The Cloudinary API secret is only used in `src/lib/cloudinary.ts`, which is marked `server-only`.

## Admin: catalog and settings

- `/admin/categories`: add, edit, reorder (up/down), show/hide, delete. Delete is blocked while a category has products or sub-categories.
- `/admin/products`: add, edit, duplicate (as an inactive `-copy` draft), delete; search, category and active filters, 20 per page.
- `/admin/settings`: every site setting. A value starting with `TODO-REPLACE` shows a warning badge in admin and is hidden on the public site (use `getPublicSiteSettings()` in `src/lib/queries.ts`).
- Images go from the browser straight to Cloudinary (`jay-dwarkesh/categories` or `jay-dwarkesh/products`, JPG/PNG/WebP, max 5 MB) using the signed route. Removing an image or deleting its product/category deletes it from Cloudinary too.
- **The Cloudinary API key must be allowed to upload (`create`) and delete.** Check *Settings > API Keys* if uploads fail with "missing permissions".
- `npm run test:catalog` runs an integration test against the database and Cloudinary in `.env.local`. It creates `zz-test-*` records and images and removes them again.
- Server logic is in `src/lib/catalog.ts` (no auth, reusable by scripts); server actions with the session check are in `src/lib/actions/catalog.ts`; which public pages get revalidated is in `src/lib/revalidate.ts`.

## Admin: voice assistant

Every admin page has a microphone button (bottom right). Say a command in Gujarati, Hindi or English, for example
"Products ખોલ", "Garlic શોધ", "White Onion Powder ડિલીટ કર", "નીચે જા", "Enquiries માં નવી બતાવ".

- **Setup:** put a Groq API key (free at <https://console.groq.com/keys>) in `GROQ_API_KEY`, in `.env.local` and in
  Vercel (*Project > Settings > Environment Variables*), then redeploy. The key is only used on the server.
- **How it works:** the browser turns speech into text (Chrome/Edge speech recognition, free; or Groq Whisper, chosen
  in the panel). `src/components/admin/voice/scan.ts` lists every visible link, button and field on the page with a
  number. `POST /api/admin/voice` (admin only) sends the command and that list to the AI, which answers with actions
  such as `click #7`, `fill #3`, `navigate /admin/products` (`src/lib/voice/`). `execute.ts` highlights the element and
  does it. One command may take up to 5 pages ("open products and search garlic"). The microphone joins a long sentence
  spoken with pauses into one command (it waits for about 1.6 s of silence), restarts itself when the browser ends a
  session, and recycles a session that has gone quiet for 20 s.
- **Safety:** only elements from the scan can be used, only same-site links, never password fields. Buttons that
  really delete (inside the site's "are you sure?" box) and Sign out need a spoken "હા / yes" (or the Yes button);
  "ના / no" cancels. "બંધ કર / stop" stops at once. Each admin has a daily cap (`VOICE_DAILY_LIMIT`, default 300).
- **Hands-free:** tick *હેન્ડ્સ-ફ્રી* in the panel to keep listening without pressing the button (browser engine only).
  The Products and Enquiries filters change the page without a reload, so listening carries on; after a real reload
  (browser reload button) it switches itself back on when the browser allows it, otherwise press the mic once.
- **Teach it words:** add lines to `src/lib/voice/glossary.ts` when it misunderstands a word you use.
- **Change the AI:** `VOICE_LLM_MODEL` picks another Groq model; `VOICE_LLM_PROVIDER=openai-compatible` with
  `VOICE_LLM_BASE_URL` and `VOICE_LLM_API_KEY` uses any OpenAI-style provider. A different API shape (such as
  Claude's) needs one more small adapter in `src/lib/voice/llm.ts`.
- `npm run test:voice` checks the server side of both voice helpers offline (no key, no database).

## Public website: voice navigation

Every public page has a microphone button (bottom left; WhatsApp stays bottom right). A visitor says or types where to
go in Gujarati, Hindi or English ("લસણ પાવડર બતાવો", "Contact ખોલો", "ભાવ પૂછવો છે", "नीचे जाओ") and the site goes
there and says one short line back. **Navigation only:** it can open a page, a category or a product, open the price
enquiry form (the visitor still fills and sends it), scroll, or go back. Nothing else exists in its code.

- **Works without setup:** product, category and page names are matched in the browser (`matchLocally` in
  `src/lib/voice/public.ts`), with Gujarati and Hindi words in `NAV_ALIASES`. Most commands never reach the AI.
- **AI only when unsure:** `POST /api/voice` sends the text and the list of category and product names to Groq
  (`openai/gpt-oss-20b`). The answer must be one action from the allowlist and name a real slug; admin, API and
  outside links are refused on the server and again in the browser. The AI never writes what is spoken: all spoken
  sentences are fixed (`LINES` in `public.ts`).
- **Voice in:** the browser's speech recognition (Chrome, Edge, Safari). One tap keeps it listening across pages
  (paused while the site speaks, so it never hears itself) until the visitor taps the red button, says "બંધ કર / stop",
  or says nothing for 3 minutes. After a full reload it switches itself back on where the browser allows it. Other browsers record a short clip for
  Groq Whisper (`POST /api/voice/transcribe`, max 8 s / 1 MB, not stored). Typing always works.
- **Voice out:** the device's own voice (free). If the device has no voice for the language (Gujarati on many iPhones
  and Windows PCs), a pre-recorded MP3 is played once `npm run voice:clips` has been run with a Google Cloud
  Text-to-Speech key (`GOOGLE_TTS_API_KEY`; free tier); commit the files it makes. Visitors can mute it.
- **Limits:** per IP 20 AI calls an hour and 60 a day; the whole site 600 AI calls and 300 Whisper calls a day
  (`PUBLIC_VOICE_DAILY_LIMIT`, `PUBLIC_VOICE_STT_DAILY_LIMIT`). Over a limit, typing and name matching keep working.
  Only calls from our own pages are accepted.
- **Settings:** `PUBLIC_VOICE_ENABLED=false` hides the button. `PUBLIC_VOICE_API_KEY` gives visitors their own Groq key
  (recommended, so visitors can never use up the admin assistant's quota); without it `GROQ_API_KEY` is used, and
  without any key the helper still works by name matching. `PUBLIC_VOICE_LLM_MODEL`, `PUBLIC_VOICE_STT_MODEL` optional.
- **Privacy:** the microphone opens only after a tap and a one-time note; no audio or text is stored, IPs are hashed.

## Project layout

```
scripts/            seed.ts, create-admin.ts (run with tsx)
src/auth.ts         Auth.js setup (Credentials provider)
src/auth.config.ts  shared auth config used by the proxy
src/proxy.ts        route protection for /admin and /api/admin
src/app/            pages and API routes (admin panel under app/admin)
src/components/     small UI components
src/lib/            db connection, validation (zod), cloudinary, queries, actions
src/models/         Mongoose models
```

## Git workflow

- **`main`**: tested, releasable code only. Never commit to `main` directly.
- **`development`**: integration branch, created from `main`.
- **`feature/<name>`**: one branch per feature, created from `development`.

```bash
git switch development
git pull
git switch -c feature/<name>          # start a feature
# ...work, then commit
git push -u origin feature/<name>
```

When a feature is done: run `npm run lint` and `npm run build`, merge the feature branch into
`development` (pull request on GitHub), and test there. When `development` is tested and stable,
merge `development` into `main`.
