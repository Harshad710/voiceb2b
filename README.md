# VoiceB2B

**A B2B ordering app for small-shop (kirana) retailers, with voice search that works in any modern browser.** Retailers browse a catalog, search by typing or by speaking in Hindi/English ("sabun", "tel", "Lays chips"), build a cart and place orders. An admin area manages orders, products and retailers.

> Portfolio project built to practice full-stack design, trust boundaries between client and server, search, and speech-to-text integration. It is tested by hand and by scripts (no automated test suite yet, see [Known limitations](#known-limitations)).

## Contents
- [Features](#features)
- [Voice search: how it works](#voice-search-how-it-works)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Key design decisions](#key-design-decisions)
- [Run it locally](#run-it-locally)
- [API overview](#api-overview)
- [How it was tested](#how-it-was-tested)
- [Known limitations](#known-limitations)
- [Project structure](#project-structure)
- [Roadmap](#roadmap)
- [License](#license)

---

## Features

**Retailer app (mobile-first)**
- Sign up and log in
- Catalog with categories, product photos, and a category drawing when a product has no photo
- Search by typing (debounced) or by voice; exact matches first, fuzzy matches only when nothing matches
- Cart saved in the browser, so it survives a refresh
- Checkout where the **server** calculates prices and totals
- Order confirmation, order history, order detail, and a profile page with order stats

**Admin area (responsive)**
- Dashboard: total, pending, processing and delivered orders, revenue, number of retailers, active products
- Orders: view all orders and change their status
- Products: add, edit, stock on/off, search words (aliases), image link, and **archive/restore instead of delete**
- Retailers: list with order counts and total spent

---

## Voice search: how it works

Speech recognition built into browsers is available only in some browsers, so VoiceB2B records the audio itself and transcribes it on its own server. This makes voice search work in any browser that can record audio.

```mermaid
sequenceDiagram
  participant U as Retailer
  participant B as Browser
  participant S as Express API
  participant G as Groq Whisper
  U->>B: taps mic and speaks
  B->>B: record clip and detect silence
  B->>S: POST /api/voice/transcribe (audio)
  S->>S: check login and usage limits
  S->>G: send audio
  G-->>S: text and confidence scores
  S->>S: filter noise and map script
  S-->>B: text and lowConfidence flag
  B->>S: GET /api/products/search?q=text
  S-->>B: matches (exact, fuzzy or none)
  B-->>U: show products or a friendly message
```

What makes it reliable:
- **The API key never reaches the browser.** The browser only sends audio.
- **Noise handling.** Speech models can invent words from coughs and background noise. The server drops low-confidence segments, filler sounds ("hmm", "umm") and known silence phrases ("thank you"). A result with only moderate confidence is accepted **only if the product search finds an exact match**, because the product catalog is a better judge than the model's own score.
- **Hindi script.** Hindi words sometimes come back in Devanagari letters. A small word map converts common product words to Roman letters so they match the search words.
- **Cost control.** Login is required, audio is capped at 1 MB, and usage limits apply per minute, per user per day and overall per day.
- **Graceful failure.** If voice fails for any reason (limit reached, service down, microphone blocked), the retailer sees one clear message and can type instead.
- **Browser details.** Chrome, Edge, Brave and Firefox record WebM/Opus and Safari records MP4/AAC, so the recorder picks the supported type. On iPhone Safari the audio context must start inside the tap, which the recorder does. The microphone needs `localhost` or HTTPS.

---

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | Next.js (App Router), React, TypeScript, Tailwind CSS, shadcn/ui components |
| State | React state; cart persisted in the browser with Zustand |
| Backend | Node.js, Express |
| Database | MongoDB with Mongoose (text index, aggregation) |
| Search | MongoDB `$text` first, Fuse.js fuzzy fallback |
| Speech to text | Groq-hosted Whisper (`whisper-large-v3-turbo`) |
| Auth | JWT (Bearer token), role checks and ownership checks |

---

## Architecture

```mermaid
flowchart LR
  B["Browser (Next.js)"] --> A["lib/api.ts and shopApi.ts"]
  A --> R["Express routes"]
  R --> C["Controllers"]
  C --> M["Mongoose models"]
  M --> D[("MongoDB")]
  C --> S["services/stt.js"]
  S --> G["Groq Whisper API"]
```

Every request follows the same chain, and no layer skips the one below it. All network calls from the admin area live in `client/lib/api.ts`, and the retailer calls in `client/lib/shopApi.ts`.

---

## Key design decisions

<details>
<summary>Open to read the reasoning</summary>

- **The client says what, the server decides how much.** The cart sends only product ids and quantities. Prices, totals and the retailer's identity come from the server (database and token), never from the request body.
- **Ownership checks, not only role checks.** A retailer can read only their own orders. Admin routes need an admin token, and every admin route was tested for 401 (no token) and 403 (retailer token).
- **Price snapshots on orders.** Each order item stores the price at purchase time, so later price changes never rewrite history.
- **Archive instead of delete.** Orders point at products; deleting a product would break old orders. Archived products disappear from the shop and from search, but order history still shows them.
- **Search cascade.** Exact text search first, fuzzy matching only if nothing matches. The response says which one it was (`exact`, `fuzzy`, `none`) and the page uses that to decide what to show.
- **Search words (aliases) grow from real data.** Each product has aliases (misspellings, Hindi words, generic names). Misheard words from voice tests were added as aliases.
- **One provider file for speech.** All speech-to-text code is in `server/services/stt.js`, so the provider can be swapped without touching the rest.
- **Optimistic UI with rollback.** Changing an order status or a stock toggle updates the screen immediately and reverts with a message if the server refuses.
- **Product photos are optional.** One `ProductImage` component shows the photo, or a category drawing if there is no photo or it fails to load. Partial photo coverage never breaks the UI.

</details>

<details>
<summary>Engineering notes: problems found and fixed</summary>

- **Noise turned into products.** Brand names in the speech prompt came back from coughs. Fix: a prompt with generic words only, plus the confidence and exact-match rules above.
- **Real words scored lower than noise.** A real "toor dal" had a lower confidence score than a real cough, so a plain threshold could not separate them. Fix: use the product search result as the judge.
- **A trusted-client bug in checkout.** An early version read prices from the request. Fix: the server now looks up products and calculates totals itself.
- **A ghost cart item.** A deleted product stayed in a saved cart with no way to remove it. Fix: a visible fallback row with a remove button, and archive instead of delete.
- **A stuck loader and a microphone left on.** Both were found only by manual testing on a throttled network and with repeated use. Fix: cancel callbacks and one cleanup function for every exit path.

</details>

---

## Run it locally

**You need:** Node.js 20 or newer, a MongoDB database you can connect to, and (optional, for voice) a free Groq API key from console.groq.com. Without a Groq key everything works except voice, which shows a friendly "unavailable" message.

**1. Backend**
```bash
cd server
npm install
cp .env.example .env
```
Open `server/.env` and set at least these values (voice limits and other settings have defaults):
```
MONGODB_URI=mongodb://localhost:27017/voiceb2b
PORT=5000
JWT_SECRET=replace_with_a_long_random_string
GROQ_API_KEY=
```
`GROQ_API_KEY` may stay empty; only voice search needs it. Then load the catalog and start the server:
```bash
node scripts/seed-products.js
npm run dev              # http://localhost:5000
```

**2. Frontend** (in a second terminal)
```bash
cd client
npm install
```
Create a file `client/.env.local` containing one line:
```
NEXT_PUBLIC_API_URL=http://localhost:5000
```
Then start it:
```bash
npm run dev              # http://localhost:3000
```

**3. Try the retailer app.** Open `http://localhost:3000`, follow the link to register, and create a retailer account (`/shop/register`). Then browse, search, use the mic, add to cart and place an order.

**4. Create the first admin.** Registration only creates retailer accounts, so there is a one-time script for the first admin:
```bash
cd server
node scripts/createFirstAdmin.js "Your Name" 9000000000 "YourStrongPassword"
```
Choose your own name, phone number and password. The script refuses to create a second account with the same phone number. Then log in at `http://localhost:3000/admin/login`.

**Environment variables.** The server reads its settings from `server/.env`. See `server/.env.example` for the full, current list with short comments. The main ones are `MONGODB_URI`, `PORT`, `JWT_SECRET`, `GROQ_API_KEY` and the voice usage limits (`VOICE_PER_MIN`, `VOICE_USER_DAILY_CAP`, `VOICE_DAILY_CAP`). The frontend needs `NEXT_PUBLIC_API_URL`. Never commit your real `.env`.

<details>
<summary>Optional: product photos and the voice test script</summary>

**Product photos.** Put raw images in `client/product-images-raw/` named after the product (for example `tata-salt.jpg`). Then:
```bash
cd client
node scripts/convert-images.js    # makes 400 px WebP files in public/products/
cd ../server
node scripts/seed-products.js     # links photos to products by file name
```
Products without a photo show a category drawing.

**Voice test script.** Record short clips into `server/voice-test/` and run:
```bash
cd server
STT_PROVIDER=groq VOICE_DEBUG=true node scripts/test-stt.js
```
On Windows PowerShell:
```powershell
$env:STT_PROVIDER="groq"; $env:VOICE_DEBUG="true"; node scripts/test-stt.js
```
It runs each clip through the same code the server uses and prints what was heard and which products the search returned. The backend must be running for the search part.

</details>

---

## API overview

| Area | Routes |
|---|---|
| Auth | `POST /api/auth/register`, `POST /api/auth/login` |
| Products (public) | `GET /api/products`, `GET /api/products/search?q=`, `GET /api/products/:id` |
| Orders (login) | `POST /api/orders`, `GET /api/orders/retailer/:retailerId`, `GET /api/orders/:id` |
| Orders (admin) | `GET /api/orders`, `PATCH /api/orders/:id/status` |
| Voice (login) | `POST /api/voice/transcribe` (raw audio, max 1 MB) |
| Admin | `GET /api/admin/stats`, `GET /api/admin/retailers`, `GET` and `POST /api/admin/products`, `PUT /api/admin/products/:id`, `PATCH /api/admin/products/:id/archive` and `/restore` |
| Health | `GET /api/health` |

---

## How it was tested

There is no automated test suite yet. Verification used:
- temporary scripts that call the real API with real tokens: 401/403 checks, input validation, usage limits and archive behaviour
- a script that runs 19 recorded voice clips through the production speech code and checks that the right product comes back: 12 of 12 clean clips matched, and coughs, throat clearing and "hmm" were rejected without showing a wrong product
- manual checks in Chrome, Edge and Brave: normal use, noise, a slow network, permission denied, backend down, and repeated use to confirm the microphone is released

---

## Known limitations

- Voice usage limits are kept in memory, so they reset when the server restarts and apply per server instance.
- Very short single words ("tel" alone) are sometimes misheard. The alias list covers common mishearings and keeps growing from real tests.
- Voice was tested by one speaker. Browser coverage so far is Chrome, Edge and Brave; Firefox and iPhone Safari are not tested yet.
- The login token is stored in the browser's local storage. That is simple, but a script injected into the page could read it. A hardened alternative is a short-lived token in memory plus an HttpOnly refresh cookie.
- Only 12 of the 47 seeded products have photos; the others use a category drawing.
- No automated tests yet, and no stock counting or payments (orders are placed and tracked only).

---

## Project structure

```
client/                      Next.js app
  app/shop/                  retailer pages (login, register, catalog, cart, checkout, orders, profile)
  app/admin/                 admin pages (dashboard, orders, products, retailers)
  components/                VoiceSearchButton, ProductImage, admin components, ui components
  lib/                       API helpers (shopApi.ts, api.ts), cart store, types, placeholder drawings
  public/products/           product photos (WebP)
  scripts/                   convert-images.js
server/                      Express API
  config/                    database connection
  controllers/ routes/       request handling and URL mapping
  models/                    User, Product, Order
  middleware/                auth, admin check, error handler, voice usage limits
  services/                  stt.js (speech to text), devanagariMap.js
  scripts/                   seed-products.js, createFirstAdmin.js, test-stt.js, list-product-names.js
```

---

## Roadmap

- Reorder button, stock counts, and a Hindi interface
- A browser-side speech detector to reject noise before upload
- A shared usage-limit store for more than one server instance
- Automated tests for the speech cleaning rules, the usage limits and the admin API

## License

The code is released under the [MIT License](LICENSE). The product photos were collected from the web for demonstration only and are **not** covered by that license; if you are a rights holder and want an image removed, please open an issue.
