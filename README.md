# MTG General Store and Logistics: website

An online shop and catalogue for MTG. Customers browse products, then check out with a cart and pay by Lipa Number or bank, or order on WhatsApp. MTG Logistics customers send air and sea cargo requests. The owner runs everything from a phone at `/admin`.

- **Website:** Next.js 16, hosted on Vercel
- **Database, photos, login:** Supabase (free plan is enough to start)

## What's in it

| Page | What it does |
| --- | --- |
| `/en`, `/sw` | Hero with search, category chips, featured products (or newest), how to order |
| `/en/products` | All products, category filter, search |
| `/en/products/<name>` | Photos, price in TSh, stock label, quantity and **Add to cart** (products with a price that are in stock), **Order on WhatsApp** (message includes product, price and link), related products |
| `/en/cart` | Cart and checkout: change quantities, then name, phone, email, pickup or delivery (address), Lipa Number or bank. Prices and stock are checked again when the order is placed |
| `/en/orders/<secret>` | The customer’s order page (private link, also emailed): order number (`MTG-1001`), status, amount, the Lipa Number or bank details with copy buttons, a box for the transaction ID, and a WhatsApp button for a payment screenshot |
| `/en/contact` | WhatsApp, phone, email, map |
| `/en/cargo` | MTG Logistics: choose air or sea, then order or freight (the old `/en/air-cargo` link leads here) |
| `/en/air-cargo/order` | **Air Cargo Order** form: items to buy abroad (name, quantity, optional link and up to 3 photos each), plus name, phone, email |
| `/en/air-cargo/freight` | **Air Cargo Freight** form: from/to, cargo lines (pieces, L × W × H in cm, kg per piece) with a live chargeable-weight estimate (volume weight ÷ 6000), plus contact details |
| `/en/sea-cargo/order` | **Sea Cargo Order** form: same as the air order form, shipped by sea |
| `/en/sea-cargo/freight` | **Sea Cargo Freight** form: from/to ports, container (shared LCL, 20ft, 40ft, 40ft High Cube or not sure), cargo lines, with a live estimate in CBM and W/M (1 CBM = 1,000 kg) |
| `/admin` | Login, then the product list: Edit, Hide/Show, Delete |
| `/admin/products/new` | Add product: photos from camera or gallery (shrunk on the phone before upload), name, price, category, description, in stock, featured |
| `/admin/categories` | Add, rename, delete categories |
| `/admin/orders` | Shop orders: “To do”, “Payment to check”, Delivered, Cancelled; search by order number, name, phone, email or transaction ID. Each order shows the customer’s transaction ID, items, delivery, contact buttons, a status (Awaiting payment, Payment to check, Paid, Delivered, Cancelled) and private notes |
| `/admin/settings` | Payment details shown at checkout and in order emails: Lipa Number (number, registered name, networks) and bank account |
| `/admin/requests` | Cargo requests from the four forms: filter by status, air or sea, and order or freight; search by reference (`AO-` air order, `AF-` air freight, `SO-` sea order, `SF-` sea freight, e.g. `SF-1001`), name, phone or email. Each request has WhatsApp, call and email buttons, its photos, a status (New, In progress, Done, Cancelled) and private notes |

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

### 5. Email notifications

**Shop orders:** a new order emails MTG (every detail plus **Open in admin**) and the customer (what they ordered, how to pay, and the link to their order page). When the customer types a transaction ID, MTG gets a “Payment to check” email. When MTG sets an order to **Paid**, the customer gets a “Payment confirmed” email.

**Cargo:** when someone sends an air or sea cargo form, two emails go out:

- **To MTG** (`EMAIL_TO`, default `info@mtgsuppliers.com`): every detail of the request, plus an **Open in admin** button. Reply-To is the customer, so pressing **Reply** answers them directly.
- **To the customer**, in the language they used: their reference number, a short summary (item names and quantities, or route and sizes), and what happens next. Reply-To is MTG. It doesn't repeat links or notes, so the form can't be used to send strangers someone else's links.

Emails are sent after the customer sees "Request received", so a slow or failed email never loses a request. It is still saved and shown at `/admin/requests`. Failures are written to the Vercel logs as "Could not send …".

Set-up uses [Resend](https://resend.com). The free plan covers 3,000 emails a month and 100 a day.

1. Create a Resend account (ideally with an MTG email address), then **Domains → Add domain**: `mtgsuppliers.com`.
2. Add the DNS records Resend shows at the domain's DNS provider. They are TXT records (DKIM and SPF) plus one MX record on the **`send` subdomain** (`send.mtgsuppliers.com`). That MX is not the domain's own MX, so `info@mtgsuppliers.com` keeps working. **Don't change the existing MX records.** Wait until Resend shows the domain as **Verified**.
3. **API Keys → Create API key** with "Sending access".
4. In Vercel, **Settings → Environment Variables**, add `RESEND_API_KEY` (the key), and optionally `EMAIL_FROM` and `EMAIL_TO` (see `.env.example`). Then redeploy.
5. Send a test request from the website and check that both emails arrive. Look in spam the first time, and mark them "Not spam".

Until `RESEND_API_KEY` is set, nothing is sent and the forms still work. Before the domain is verified, Resend only accepts `EMAIL_FROM=onboarding@resend.dev`, and then only sends to the Resend account's own address. That's handy for a quick test.

## Notes

- **Logo:** made from the client's logo image. `public/logo-wide.png` (header and footer), `public/logo.png` (original stacked layout), `public/logo-mark.png` (symbol only), `public/og.png` (link previews), and `src/app/icon.png` / `apple-icon.png` (browser tab and phone home screen). Brand colours in `globals.css` match the logo: navy `#04306e`, green `#147806`.
- **Updates show immediately:** public pages are cached and refreshed the moment the admin saves.
- **Backups:** the free plan has no automatic backups. Export the `products` and `shop_orders` tables (Table Editor → Export to CSV) now and then, or move to Supabase Pro.
- **Shop orders and payment:** payment is manual. The customer pays by Lipa Number or bank using the details in `/admin/settings`, then types the transaction ID on their order page. MTG checks it against its statement and sets the order to **Paid** in `/admin/orders`. The menu shows how many payments are waiting to be checked. Orders are priced by the database from the products table, so prices changed in the browser have no effect. Hidden, out-of-stock and “Call for price” products can’t be ordered. Delivery is agreed and paid separately. The order total covers the items only. An order’s page is only reachable through its secret link, and the database accepts at most 5 orders per phone or email in 10 minutes. **Fill in `/admin/settings` before going live.** Until then, customers are told the payment details will follow.
- **Photo space:** photos are about 150–300 KB each after shrinking, so the free 1 GB holds roughly 4,000 or more.
- **Cargo requests:** air and sea, saved in the `cargo_requests` table (the `mode` column says which) and shown at `/admin/requests` (the menu shows how many are new). Customers' photos go in the private `cargo-photos` bucket, which only admins can view. The database accepts at most 5 requests per phone number or email in 10 minutes, and the forms have a hidden field that catches simple bots. Email notifications: see "5. Email notifications" above. Deleting a request also deletes its photos. A photo a customer uploads but never sends stays in `cargo-photos/incoming`; clear old ones now and then in Storage if space gets tight.
- **Updating an existing database:** after pulling changes that touch [supabase/schema.sql](supabase/schema.sql), run the whole file again in the SQL Editor. It only adds what is missing.
