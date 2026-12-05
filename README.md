# MTG General Store and Logistics: website

A product catalogue for MTG. Customers browse products and order on WhatsApp. The owner adds, edits, hides and deletes products from a phone at `/admin`.

- **Website:** Next.js 16, hosted on Vercel
- **Database, photos, login:** Supabase (free plan is enough to start)

## What's in it

| Page | What it does |
| --- | --- |
| `/en`, `/sw` | Hero with search, category chips, featured products (or newest), how to order |
| `/en/products` | All products, category filter, search |
| `/en/products/<name>` | Photos, price in TSh, stock label, **Order on WhatsApp** (message includes product, price and link), related products |
| `/en/contact` | WhatsApp, phone, email, map |
| `/en/air-cargo` | MTG Logistics: choose between the two air cargo forms |
| `/en/air-cargo/order` | **Air Cargo Order** form: items to buy abroad (name, quantity, optional link and up to 3 photos each), plus name, phone, email |
| `/en/air-cargo/freight` | **Air Cargo Freight** form: from/to, cargo lines (pieces, L × W × H in cm, kg per piece) with a live chargeable-weight estimate, plus contact details |
| `/admin` | Login, then the product list: Edit, Hide/Show, Delete |
| `/admin/products/new` | Add product: photos from camera or gallery (shrunk on the phone before upload), name, price, category, description, in stock, featured |
| `/admin/categories` | Add, rename, delete categories |
| `/admin/requests` | Air cargo requests from the two forms: filter, search by reference (`AO-1001` order, `AF-1001` freight), name, phone or email. Each request has WhatsApp, call and email buttons, its photos, a status (New, In progress, Done, Cancelled) and private notes |

Leaving the price empty shows "Call for price". Filling in an **old price** higher than the price shows it crossed out with a **Sale!** badge. A hidden or deleted product's link shows "This product is no longer available" instead of an error.

### Languages: English and Swahili

- Every public page exists in both languages: `/en/...` and `/sw/...`. The **EN | SW** switch in the header keeps you on the same page.
- First-time visitors get English (`defaultLocale` in [src/lib/i18n.ts](src/lib/i18n.ts)). The site remembers each visitor's choice. Addresses without a language (`/`, `/products`) redirect to it.
- All website text, including the pre-filled WhatsApp messages, is in [src/lib/i18n.ts](src/lib/i18n.ts).
- Categories have an English and a Swahili name (the 28 starting ones are already translated). Products have one name, plus an optional Swahili description. Anything left empty in Swahili shows the English text.
- Search finds products by English or Swahili words.
- The admin panel is in English.

Business details (phone, WhatsApp, email, address) are in [src/lib/site.ts](src/lib/site.ts). Brand colours are in [src/app/globals.css](src/app/globals.css).

## Setup (about 20 minutes)

### 1. Supabase

1. Create a project at [supabase.com](https://supabase.com) under an account the client owns or can access. Choose the region closest to Tanzania that's offered.
2. **SQL Editor → New query**: paste all of [supabase/schema.sql](supabase/schema.sql) and run it. This creates the tables, security rules, the `product-photos` and `cargo-photos` storage buckets and the starting categories.
3. **Authentication → Users → Add user**: create the owner's login (email and password, tick "Auto confirm").
4. Make that user an admin. In the SQL Editor run:
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'owner@example.com';
   ```
   Repeat for any staff account. Only users in `admins` can change anything.
5. **Authentication → Sign In / Providers → Email**: turn **off** "Allow new users to sign up", so nobody else can create an account.
6. **Project Settings → API Keys**: copy the project URL and the publishable (or anon) key.

### 2. Run locally

```bash
cp .env.example .env.local   # then paste in the URL and key
npm install
npm run dev                  # http://localhost:3000, admin at /admin
```

Without the keys the site runs in **preview mode**: it shows sample products (from [src/lib/preview-data.ts](src/lib/preview-data.ts), with drawings in `public/demo/`) and a yellow "Preview" notice, so the design can be shown to the client. Admin login is disabled. Once the keys are added, only the real products appear.

### 3. Deploy to Vercel

1. Push this repo to GitHub and import it in Vercel.
2. Add the three variables from `.env.example` under **Settings → Environment Variables**, then deploy. If the project is linked through Vercel's Supabase integration (prefix `MTG`), it already supplies `NEXT_PUBLIC_MTG_SUPABASE_URL` and `NEXT_PUBLIC_MTG_SUPABASE_ANON_KEY`, which the site also reads. Redeploy after changing any `NEXT_PUBLIC_` variable, because those values are fixed when the site is built.
3. `vercel.json` sets a daily call to `/api/keepalive`, which keeps the free Supabase project from pausing after a quiet week.

### 4. Connect the domain

In Vercel, **Settings → Domains**: add `mtgsuppliers.com` and `www.mtgsuppliers.com`, then add the A and CNAME records Vercel shows at the domain's DNS provider.

**Don't touch the MX records.** The domain has email (`info@mtgsuppliers.com`), and changing MX would stop it working. If an old website is on the domain, it is replaced when DNS switches, so agree the timing with the client.

## Notes

- **Logo:** made from the client's logo image. `public/logo-wide.png` (header and footer), `public/logo.png` (original stacked layout), `public/logo-mark.png` (symbol only), `public/og.png` (link previews), and `src/app/icon.png` / `apple-icon.png` (browser tab and phone home screen). Brand colours in `globals.css` match the logo: navy `#04306e`, green `#147806`.
- **Updates show immediately:** public pages are cached and refreshed the moment the admin saves.
- **Backups:** the free plan has no automatic backups. Export the `products` table (Table Editor → Export to CSV) now and then, or move to Supabase Pro.
- **Photo space:** photos are about 150–300 KB each after shrinking, so the free 1 GB holds roughly 4,000 or more.
- **Air cargo requests:** saved in the `cargo_requests` table and shown at `/admin/requests` (the menu shows how many are new). Customers' photos go in the private `cargo-photos` bucket, which only admins can view. The database accepts at most 5 requests per phone number or email in 10 minutes, and the forms have a hidden field that catches simple bots. Email notifications are not switched on yet. Deleting a request also deletes its photos. A photo a customer uploads but never sends stays in `cargo-photos/incoming`; clear old ones now and then in Storage if space gets tight.
- **Updating an existing database:** after pulling changes that touch [supabase/schema.sql](supabase/schema.sql), run the whole file again in the SQL Editor. It only adds what is missing.
