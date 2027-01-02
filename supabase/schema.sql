-- MTG General Store and Logistics: database setup
-- Run once in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run.
-- Safe to re-run: it only creates what is missing.

-- ---------------------------------------------------------------------------
-- Admins: only users listed here can change products and photos.
-- ---------------------------------------------------------------------------
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admins enable row level security;

drop policy if exists "admins read own row" on public.admins;
create policy "admins read own row" on public.admins
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

-- ---------------------------------------------------------------------------
-- Categories
-- ---------------------------------------------------------------------------
create table if not exists public.categories (
  id bigint generated always as identity primary key,
  name text not null unique,
  name_sw text,                                             -- Swahili name (optional; English is used if empty)
  slug text not null unique,
  section text not null default 'shop',                     -- 'shop' = store products, 'logistics' = MTG Logistics services
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

alter table public.categories add column if not exists name_sw text;
alter table public.categories add column if not exists section text not null default 'shop';
alter table public.categories drop constraint if exists categories_section_check;
alter table public.categories add constraint categories_section_check check (section in ('shop', 'logistics'));

alter table public.categories enable row level security;

drop policy if exists "categories are public" on public.categories;
create policy "categories are public" on public.categories
  for select to anon, authenticated using (true);

drop policy if exists "admins manage categories" on public.categories;
create policy "admins manage categories" on public.categories
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Products
-- ---------------------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category_id bigint references public.categories (id) on delete set null,
  price numeric(14, 0) check (price is null or price >= 0), -- TSh; null = "Call for price"
  old_price numeric(14, 0) check (old_price is null or old_price >= 0), -- optional; higher than price = "Sale!" badge
  description text not null default '',
  description_sw text,                                      -- Swahili description (optional; English is used if empty)
  images text[] not null default '{}',                      -- paths in the product-photos bucket; first = main photo
  in_stock boolean not null default true,
  is_featured boolean not null default false,
  is_visible boolean not null default true,                 -- false = hidden from the website
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.products add column if not exists description_sw text;
alter table public.products add column if not exists old_price numeric(14, 0) check (old_price is null or old_price >= 0);

create index if not exists products_category_idx on public.products (category_id);
create index if not exists products_created_idx on public.products (created_at desc);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists products_touch on public.products;
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();

alter table public.products enable row level security;

drop policy if exists "visible products are public" on public.products;
create policy "visible products are public" on public.products
  for select to anon, authenticated using (is_visible or public.is_admin());

drop policy if exists "admins insert products" on public.products;
create policy "admins insert products" on public.products
  for insert to authenticated with check (public.is_admin());

drop policy if exists "admins update products" on public.products;
create policy "admins update products" on public.products
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admins delete products" on public.products;
create policy "admins delete products" on public.products
  for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Table access for the website. Newer Supabase projects don't give the
-- website's roles access to tables created in SQL, so it is granted here.
-- The row level security policies above still decide which rows each role
-- can see or change.
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;

grant select on public.categories, public.products to anon, authenticated;
grant insert, update, delete on public.categories, public.products to authenticated;
grant select on public.admins to authenticated;

grant usage, select on sequence public.categories_id_seq to authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Photo storage: public bucket, only admins can upload or delete.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-photos', 'product-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "admins upload product photos" on storage.objects;
create policy "admins upload product photos" on storage.objects
  for insert to authenticated with check (bucket_id = 'product-photos' and public.is_admin());

drop policy if exists "admins update product photos" on storage.objects;
create policy "admins update product photos" on storage.objects
  for update to authenticated using (bucket_id = 'product-photos' and public.is_admin());

drop policy if exists "admins delete product photos" on storage.objects;
create policy "admins delete product photos" on storage.objects
  for delete to authenticated using (bucket_id = 'product-photos' and public.is_admin());

-- ---------------------------------------------------------------------------
-- Cargo requests (the cargo_requests table, submit_cargo_request() and the
-- cargo-photos bucket) moved to MNN Forwarding's website, which shares this
-- database. Its own supabase/schema.sql creates and updates them; this file
-- leaves them alone, so running it again can't undo MNN's changes.
-- MTG's own air cargo requests are separate: everything below starts with mtg.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- MTG air cargo requests: the website's Air Cargo Order and Air Cargo Freight
-- forms. Customers never touch the table: the website calls
-- submit_mtg_cargo_request(), which checks the data and saves it. Only admins
-- can read, update or delete requests (in /admin/requests).
-- ---------------------------------------------------------------------------
create table if not exists public.mtg_cargo_requests (
  id bigint generated always as identity (start with 1001) primary key,   -- shown as MTG-AO-1001 (order) or MTG-AF-1001 (freight)
  kind text not null check (kind in ('order', 'freight')),                -- 'order' = buy and bring for me, 'freight' = ship my goods
  status text not null default 'new' check (status in ('new', 'in_progress', 'done', 'cancelled')),
  name text not null,
  phone text not null,
  email text not null,
  locale text not null default 'en',                                      -- language the customer used: 'en' or 'sw'
  from_place text,                                                        -- freight only
  to_place text,                                                          -- freight only
  items jsonb not null,                                                   -- order: name, qty, link, photos; freight: description, pieces, length, width, height (cm), weight (kg per piece)
  photos text[] not null default '{}',                                    -- every photo path in items, in the mtg-cargo-photos bucket
  notes text not null default '',
  admin_notes text not null default '',                                   -- MTG's own notes, never shown to the customer
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists mtg_cargo_requests_created_idx on public.mtg_cargo_requests (created_at desc);
create index if not exists mtg_cargo_requests_status_idx on public.mtg_cargo_requests (status);

drop trigger if exists mtg_cargo_requests_touch on public.mtg_cargo_requests;
create trigger mtg_cargo_requests_touch before update on public.mtg_cargo_requests
  for each row execute function public.touch_updated_at();

alter table public.mtg_cargo_requests enable row level security;

drop policy if exists "admins read mtg cargo requests" on public.mtg_cargo_requests;
create policy "admins read mtg cargo requests" on public.mtg_cargo_requests
  for select to authenticated using (public.is_admin());

drop policy if exists "admins update mtg cargo requests" on public.mtg_cargo_requests;
create policy "admins update mtg cargo requests" on public.mtg_cargo_requests
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admins delete mtg cargo requests" on public.mtg_cargo_requests;
create policy "admins delete mtg cargo requests" on public.mtg_cargo_requests
  for delete to authenticated using (public.is_admin());

grant select, update, delete on public.mtg_cargo_requests to authenticated;

-- The one way in for customers. The website checks the form first; this checks
-- everything again (anyone can call it with the public key) and returns the request number.
create or replace function public.submit_mtg_cargo_request(
  p_kind text,
  p_name text,
  p_phone text,
  p_email text,
  p_locale text,
  p_from text,
  p_to text,
  p_items jsonb,
  p_notes text
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  item jsonb;
  field text;
  photo_paths text[] := '{}';
  new_id bigint;
begin
  if p_kind is null or p_kind not in ('order', 'freight') then raise exception 'invalid kind'; end if;
  if char_length(coalesce(trim(p_name), '')) not between 2 and 120 then raise exception 'invalid name'; end if;
  if char_length(coalesce(trim(p_phone), '')) not between 7 and 30 then raise exception 'invalid phone'; end if;
  if char_length(coalesce(p_email, '')) > 200 or coalesce(p_email, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'invalid email';
  end if;
  if char_length(coalesce(p_notes, '')) > 2000 then raise exception 'invalid notes'; end if;
  if p_kind = 'freight' and (
       char_length(coalesce(trim(p_from), '')) not between 2 and 120
    or char_length(coalesce(trim(p_to), '')) not between 2 and 120) then
    raise exception 'invalid route';
  end if;

  if jsonb_typeof(p_items) is distinct from 'array' then raise exception 'invalid items'; end if;
  if jsonb_array_length(p_items) not between 1 and 30 or char_length(p_items::text) > 100000 then
    raise exception 'invalid items';
  end if;

  for item in select value from jsonb_array_elements(p_items) loop
    if jsonb_typeof(item) <> 'object' then raise exception 'invalid items'; end if;

    -- What it is, and how many (a whole number).
    field := case when p_kind = 'order' then 'name' else 'description' end;
    if jsonb_typeof(item -> field) is distinct from 'string' or char_length(trim(item ->> field)) not between 1 and 200 then
      raise exception 'invalid items';
    end if;
    field := case when p_kind = 'order' then 'qty' else 'pieces' end;
    if jsonb_typeof(item -> field) is distinct from 'number' then raise exception 'invalid items'; end if;
    if (item ->> field)::numeric not between 1 and 100000 or (item ->> field)::numeric <> floor((item ->> field)::numeric) then
      raise exception 'invalid items';
    end if;

    if p_kind = 'order' then
      -- The link is optional, but must be a web address: admins click it.
      if jsonb_typeof(item -> 'link') is distinct from 'string' or char_length(item ->> 'link') > 500
         or (item ->> 'link' <> '' and item ->> 'link' !~* '^https?://\S+$') then
        raise exception 'invalid items';
      end if;
      if jsonb_typeof(item -> 'photos') is distinct from 'array' then raise exception 'invalid photos'; end if;
      if jsonb_array_length(item -> 'photos') > 3
         or exists (select 1 from jsonb_array_elements(item -> 'photos') as p
                    where jsonb_typeof(p) <> 'string' or p #>> '{}' !~ '^incoming/[0-9a-f-]{36}\.jpg$') then
        raise exception 'invalid photos';
      end if;
      photo_paths := photo_paths || array(select jsonb_array_elements_text(item -> 'photos'));
    else
      foreach field in array array['length', 'width', 'height', 'weight'] loop
        if jsonb_typeof(item -> field) is distinct from 'number' then raise exception 'invalid items'; end if;
        if (item ->> field)::numeric <= 0
           or (item ->> field)::numeric > (case when field = 'weight' then 10000 else 1000 end) then
          raise exception 'invalid items';
        end if;
      end loop;
    end if;
  end loop;

  -- A simple brake on floods: at most 5 requests per phone or email in 10 minutes.
  if (select count(*) from public.mtg_cargo_requests
      where created_at > now() - interval '10 minutes'
        and (phone = trim(p_phone) or lower(email) = lower(trim(p_email)))) >= 5 then
    raise exception 'too many requests';
  end if;

  insert into public.mtg_cargo_requests (kind, name, phone, email, locale, from_place, to_place, items, photos, notes)
  values (
    p_kind,
    trim(p_name),
    trim(p_phone),
    lower(trim(p_email)),
    case when p_locale = 'sw' then 'sw' else 'en' end,
    case when p_kind = 'freight' then trim(p_from) end,
    case when p_kind = 'freight' then trim(p_to) end,
    p_items,
    photo_paths,
    coalesce(trim(p_notes), '')
  )
  returning id into new_id;

  return new_id;
end;
$$;

revoke execute on function public.submit_mtg_cargo_request(text, text, text, text, text, text, text, jsonb, text) from public;
grant execute on function public.submit_mtg_cargo_request(text, text, text, text, text, text, text, jsonb, text) to anon, authenticated;

-- Photos customers attach to an Air Cargo Order (e.g. a screenshot of the product).
-- Private bucket: anyone can upload into incoming/, only admins can view or delete.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mtg-cargo-photos', 'mtg-cargo-photos', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

drop policy if exists "anyone uploads mtg cargo photos" on storage.objects;
create policy "anyone uploads mtg cargo photos" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'mtg-cargo-photos' and name ~ '^incoming/[0-9a-f-]{36}\.jpg$');

drop policy if exists "admins read mtg cargo photos" on storage.objects;
create policy "admins read mtg cargo photos" on storage.objects
  for select to authenticated using (bucket_id = 'mtg-cargo-photos' and public.is_admin());

drop policy if exists "admins delete mtg cargo photos" on storage.objects;
create policy "admins delete mtg cargo photos" on storage.objects
  for delete to authenticated using (bucket_id = 'mtg-cargo-photos' and public.is_admin());

-- ---------------------------------------------------------------------------
-- Payment details shown at checkout (Lipa Number and bank). One row, edited
-- by the owner in /admin/settings. Everyone can read it: it is shown to
-- every customer who places an order.
-- ---------------------------------------------------------------------------
create table if not exists public.payment_settings (
  id int primary key default 1 check (id = 1),
  lipa_number text not null default '',
  lipa_name text not null default '',            -- name the Lipa Number is registered under
  lipa_note text not null default '',            -- e.g. "M-Pesa, Mixx by Yas, Airtel Money"
  bank_name text not null default '',
  bank_account_name text not null default '',
  bank_account_number text not null default '',
  bank_branch text not null default '',
  updated_at timestamptz not null default now()
);

insert into public.payment_settings (id) values (1) on conflict (id) do nothing;

drop trigger if exists payment_settings_touch on public.payment_settings;
create trigger payment_settings_touch before update on public.payment_settings
  for each row execute function public.touch_updated_at();

alter table public.payment_settings enable row level security;

drop policy if exists "payment settings are public" on public.payment_settings;
create policy "payment settings are public" on public.payment_settings
  for select to anon, authenticated using (true);

drop policy if exists "admins update payment settings" on public.payment_settings;
create policy "admins update payment settings" on public.payment_settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

grant select on public.payment_settings to anon, authenticated;
grant update on public.payment_settings to authenticated;

-- ---------------------------------------------------------------------------
-- Shop orders: cart checkout with manual payment (Lipa Number or bank).
-- Customers never touch the table: place_shop_order() prices the cart from the
-- products table (so a changed price in the browser has no effect), and each
-- order gets a secret token for its page (/en/orders/<token>), read through
-- get_shop_order() and paid through submit_payment_reference().
-- ---------------------------------------------------------------------------
create table if not exists public.shop_orders (
  id bigint generated always as identity (start with 1001) primary key,   -- shown as MTG-1001
  token uuid not null unique default gen_random_uuid(),
  status text not null default 'awaiting_payment'
    check (status in ('awaiting_payment', 'payment_submitted', 'paid', 'delivered', 'cancelled')),
  name text not null,
  phone text not null,
  email text not null,
  locale text not null default 'en',
  delivery text not null check (delivery in ('pickup', 'delivery')),
  address text not null default '',                                       -- delivery only
  notes text not null default '',
  payment_method text not null check (payment_method in ('lipa', 'bank')),
  payment_reference text not null default '',                             -- transaction ID the customer typed
  items jsonb not null,                                                   -- product_id, slug, name, price, qty (prices at order time)
  total numeric(14, 0) not null check (total >= 0),                       -- TSh, items only (delivery is agreed separately)
  admin_notes text not null default '',
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists shop_orders_created_idx on public.shop_orders (created_at desc);
create index if not exists shop_orders_status_idx on public.shop_orders (status);

drop trigger if exists shop_orders_touch on public.shop_orders;
create trigger shop_orders_touch before update on public.shop_orders
  for each row execute function public.touch_updated_at();

alter table public.shop_orders enable row level security;

drop policy if exists "admins read shop orders" on public.shop_orders;
create policy "admins read shop orders" on public.shop_orders
  for select to authenticated using (public.is_admin());

drop policy if exists "admins update shop orders" on public.shop_orders;
create policy "admins update shop orders" on public.shop_orders
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admins delete shop orders" on public.shop_orders;
create policy "admins delete shop orders" on public.shop_orders
  for delete to authenticated using (public.is_admin());

grant select, update, delete on public.shop_orders to authenticated;

-- Places an order. p_items: [{"product_id": "<uuid>", "qty": 2}, ...].
-- Fails with "unavailable" if a product is hidden, out of stock, has no price or doesn't exist.
create or replace function public.place_shop_order(
  p_name text,
  p_phone text,
  p_email text,
  p_locale text,
  p_delivery text,
  p_address text,
  p_notes text,
  p_payment_method text,
  p_items jsonb
)
returns table (order_id bigint, order_token uuid, order_total numeric)
language plpgsql
security definer
set search_path = ''
as $$
declare
  priced jsonb;
  wanted int;
  found_count int;
  sum_total numeric;
begin
  if char_length(coalesce(trim(p_name), '')) not between 2 and 120 then raise exception 'invalid name'; end if;
  if char_length(coalesce(trim(p_phone), '')) not between 7 and 30 then raise exception 'invalid phone'; end if;
  if char_length(coalesce(p_email, '')) > 200 or coalesce(p_email, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'invalid email';
  end if;
  if p_delivery is null or p_delivery not in ('pickup', 'delivery') then raise exception 'invalid delivery'; end if;
  if p_delivery = 'delivery' and char_length(coalesce(trim(p_address), '')) not between 5 and 500 then
    raise exception 'invalid address';
  end if;
  if char_length(coalesce(p_notes, '')) > 2000 then raise exception 'invalid notes'; end if;
  if p_payment_method is null or p_payment_method not in ('lipa', 'bank') then raise exception 'invalid payment method'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'invalid items';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_items) as e
    where jsonb_typeof(e -> 'qty') is distinct from 'number'
       or (e ->> 'qty')::numeric not between 1 and 1000
       or (e ->> 'qty')::numeric <> floor((e ->> 'qty')::numeric)
       or coalesce(e ->> 'product_id', '') !~ '^[0-9a-f-]{36}$'
  ) then
    raise exception 'invalid items';
  end if;

  -- A simple brake on floods: at most 5 orders per phone or email in 10 minutes.
  if (select count(*) from public.shop_orders
      where created_at > now() - interval '10 minutes'
        and (phone = trim(p_phone) or lower(email) = lower(trim(p_email)))) >= 5 then
    raise exception 'too many requests';
  end if;

  -- One line per product (quantities of repeated products are added up), priced from the products table.
  with wanted_lines as (
    select (e ->> 'product_id')::uuid as product_id, sum((e ->> 'qty')::int) as qty
    from jsonb_array_elements(p_items) as e
    group by 1
  )
  select
    (select count(*) from wanted_lines),
    count(p.id),
    coalesce(jsonb_agg(jsonb_build_object('product_id', p.id, 'slug', p.slug, 'name', p.name, 'price', p.price, 'qty', w.qty)
                       order by p.name) filter (where p.id is not null), '[]'),
    coalesce(sum(p.price * w.qty), 0)
  into wanted, found_count, priced, sum_total
  from wanted_lines w
  left join public.products p
    on p.id = w.product_id and p.is_visible and p.in_stock and p.price is not null;

  if found_count <> wanted then raise exception 'unavailable'; end if;
  if sum_total > 99999999999999 then raise exception 'invalid items'; end if;

  return query
  insert into public.shop_orders (name, phone, email, locale, delivery, address, notes, payment_method, items, total)
  values (
    trim(p_name),
    trim(p_phone),
    lower(trim(p_email)),
    case when p_locale = 'sw' then 'sw' else 'en' end,
    p_delivery,
    case when p_delivery = 'delivery' then trim(p_address) else '' end,
    coalesce(trim(p_notes), ''),
    p_payment_method,
    priced,
    sum_total
  )
  returning id, token, total;
end;
$$;

-- What the customer's order page shows. Only someone with the secret token can see it.
create or replace function public.get_shop_order(p_token uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', id, 'status', status, 'name', name, 'phone', phone, 'email', email, 'locale', locale,
    'delivery', delivery, 'address', address, 'notes', notes, 'payment_method', payment_method,
    'payment_reference', payment_reference, 'items', items, 'total', total, 'created_at', created_at
  )
  from public.shop_orders
  where token = p_token;
$$;

-- The customer types the transaction ID after paying. Allowed until MTG marks the order paid.
-- Returns the order id, or null if there is no such order or it can't take a payment any more.
create or replace function public.submit_payment_reference(p_token uuid, p_reference text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  updated_id bigint;
begin
  if char_length(coalesce(trim(p_reference), '')) not between 4 and 60 then raise exception 'invalid reference'; end if;
  update public.shop_orders
     set payment_reference = trim(p_reference), status = 'payment_submitted'
   where token = p_token and status in ('awaiting_payment', 'payment_submitted')
  returning id into updated_id;
  return updated_id;
end;
$$;

revoke execute on function public.place_shop_order(text, text, text, text, text, text, text, text, jsonb) from public;
revoke execute on function public.get_shop_order(uuid) from public;
revoke execute on function public.submit_payment_reference(uuid, text) from public;
grant execute on function public.place_shop_order(text, text, text, text, text, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.get_shop_order(uuid) to anon, authenticated;
grant execute on function public.submit_payment_reference(uuid, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Starting categories (from MTG's current list). Edit them later in /admin/categories.
-- ---------------------------------------------------------------------------
insert into public.categories (name, name_sw, slug, sort_order) values
  ('Baby and Nursery', 'Watoto Wachanga na Malezi', 'baby-and-nursery', 10),
  ('Bathing Accessories', 'Vifaa vya Kuogea', 'bathing-accessories', 20),
  ('Beans', 'Maharage', 'beans', 30),
  ('Brain & Memory', 'Ubongo na Kumbukumbu', 'brain-and-memory', 40),
  ('Children Health', 'Afya ya Watoto', 'children-health', 50),
  ('Children Play and Learning', 'Michezo na Elimu ya Watoto', 'children-play-and-learning', 60),
  ('Cholesterol', 'Lehemu (Cholesterol)', 'cholesterol', 70),
  ('Cleaning and Air Freshener', 'Usafi na Viburudisha Hewa', 'cleaning-and-air-freshener', 80),
  ('Cleanser', 'Visafishaji Ngozi', 'cleanser', 90),
  ('Constipation Treatment', 'Tiba ya Kukosa Choo', 'constipation-treatment', 100),
  ('Dental', 'Afya ya Kinywa na Meno', 'dental', 110),
  ('Deodorant and Antiperspirants', 'Deodoranti na Vizuia Jasho', 'deodorant-and-antiperspirants', 120),
  ('Diabetic Vitamins', 'Vitamini kwa Wenye Kisukari', 'diabetic-vitamins', 130),
  ('Diet and Weight Management', 'Lishe na Udhibiti wa Uzito', 'diet-and-weight-management', 140),
  ('Digestive Health', 'Afya ya Mmeng''enyo wa Chakula', 'digestive-health', 150),
  ('Energy', 'Nguvu na Nishati', 'energy', 160),
  ('Everyday Living Aid', 'Vifaa vya Matumizi ya Kila Siku', 'everyday-living-aid', 170),
  ('Eye Health', 'Afya ya Macho', 'eye-health', 180),
  ('Face Wash', 'Sabuni za Uso', 'face-wash', 190),
  ('Fragrance', 'Manukato', 'fragrance', 200),
  ('Hair Care', 'Utunzaji wa Nywele', 'hair-care', 210),
  ('Hair, Nails & Skin', 'Nywele, Kucha na Ngozi', 'hair-nails-and-skin', 220),
  ('Health and Safety', 'Afya na Usalama', 'health-and-safety', 230),
  ('Heart & Circulation', 'Moyo na Mzunguko wa Damu', 'heart-and-circulation', 240),
  ('Home and Gardens', 'Nyumbani na Bustani', 'home-and-gardens', 250),
  ('Immune Support', 'Kinga ya Mwili', 'immune-support', 260),
  ('Joint Health', 'Afya ya Viungo', 'joint-health', 270),
  ('Kidney Support', 'Afya ya Figo', 'kidney-support', 280)
on conflict (slug) do update set name_sw = coalesce(public.categories.name_sw, excluded.name_sw);

-- Added from MTG's full category list (November 2026). Skips any category that
-- already exists with the same name or web address, e.g. one added in /admin.
insert into public.categories (name, name_sw, slug, section, sort_order) values
  ('Laundry', 'Sabuni na Vifaa vya Kufulia', 'laundry', 'shop', 290),
  ('Liver Support', 'Afya ya Ini', 'liver-support', 'shop', 300),
  ('Makeup', 'Vipodozi', 'makeup', 'shop', 310),
  ('Men''s Health', 'Afya ya Wanaume', 'mens-health', 'shop', 320),
  ('Men''s Products', 'Bidhaa za Wanaume', 'mens-products', 'shop', 330),
  ('Mood & Anxiety', 'Hisia na Wasiwasi', 'mood-and-anxiety', 'shop', 340),
  ('Multivitamins', 'Multivitamini', 'multivitamins', 'shop', 350),
  ('Packaging', 'Vifungashio', 'packaging', 'shop', 360),
  ('Pregnancy & Fertility', 'Ujauzito na Uzazi', 'pregnancy-and-fertility', 'shop', 370),
  ('Rice', 'Mchele', 'rice', 'shop', 380),
  ('Serum', 'Seramu za Ngozi', 'serum', 'shop', 390),
  ('Sexual Health', 'Afya ya Tendo la Ndoa', 'sexual-health', 'shop', 400),
  ('Skincare', 'Utunzaji wa Ngozi', 'skincare', 'shop', 410),
  ('Sleep & Relaxation', 'Usingizi na Utulivu', 'sleep-and-relaxation', 'shop', 420),
  ('Stress', 'Msongo wa Mawazo', 'stress', 'shop', 430),
  ('Sun Cream & Lotion', 'Krimu na Losheni za Jua', 'sun-cream-and-lotion', 'shop', 440),
  ('Supplements', 'Virutubisho', 'supplements', 'shop', 450),
  ('Technical Equipment', 'Vifaa vya Kiufundi', 'technical-equipment', 'shop', 460),
  ('Washing and Bathing', 'Kuosha na Kuoga', 'washing-and-bathing', 'shop', 470),
  ('Women''s Health', 'Afya ya Wanawake', 'womens-health', 'shop', 480)
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- After creating the owner's login (Authentication -> Users -> Add user),
-- make that account an admin by running (with the real email):
--
--   insert into public.admins (user_id)
--   select id from auth.users where email = 'owner@example.com';
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- Home page slides: offers and holidays (Valentine, Eid, Christmas...), made by
-- the owner in /admin/slides. Each shows above "On sale now" or "New arrivals"
-- between its dates. The Valentine slide is added only when the table is first
-- created, so running this again never brings back a slide the owner deleted.
-- ---------------------------------------------------------------------------
do $$
begin
  if to_regclass('public.mtg_slides') is null then
    create table public.mtg_slides (
      id bigint generated always as identity primary key,
      section text not null check (section in ('sale', 'new')),
      kicker text not null default '' check (char_length(kicker) <= 60),      -- small line above the title
      kicker_sw text not null default '' check (char_length(kicker_sw) <= 60),
      title text not null check (char_length(title) between 1 and 80),        -- "{percent}" shows the biggest discount
      title_sw text not null default '' check (char_length(title_sw) <= 80),
      body text not null default '' check (char_length(body) <= 160),
      body_sw text not null default '' check (char_length(body_sw) <= 160),
      photo text,                                                             -- path in product-photos; null = a product's photo
      color text not null default 'red',                                      -- a name from src/lib/slides.ts
      starts_on date,                                                         -- first and last day shown; null = no limit
      ends_on date,
      is_active boolean not null default true,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now(),
      check (starts_on is null or ends_on is null or starts_on <= ends_on)
    );

    insert into public.mtg_slides (section, kicker, kicker_sw, title, title_sw, body, body_sw, color, starts_on, ends_on)
    values ('sale', 'Happy Valentine', 'Heri ya Valentine', 'Happy Valentine discount', 'Punguzo la Valentine',
      'Treat someone you love. Save up to {percent}%.', 'Mpe zawadi umpendaye. Okoa hadi {percent}%.',
      'pink', '2027-01-01', '2027-02-14');
  end if;
end;
$$;

drop trigger if exists mtg_slides_touch on public.mtg_slides;
create trigger mtg_slides_touch before update on public.mtg_slides
  for each row execute function public.touch_updated_at();

alter table public.mtg_slides enable row level security;

drop policy if exists "active mtg slides are public" on public.mtg_slides;
create policy "active mtg slides are public" on public.mtg_slides
  for select to anon, authenticated using (is_active or public.is_admin());

drop policy if exists "admins insert mtg slides" on public.mtg_slides;
create policy "admins insert mtg slides" on public.mtg_slides
  for insert to authenticated with check (public.is_admin());

drop policy if exists "admins update mtg slides" on public.mtg_slides;
create policy "admins update mtg slides" on public.mtg_slides
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admins delete mtg slides" on public.mtg_slides;
create policy "admins delete mtg slides" on public.mtg_slides
  for delete to authenticated using (public.is_admin());

grant select on public.mtg_slides to anon, authenticated;
grant insert, update, delete on public.mtg_slides to authenticated;
