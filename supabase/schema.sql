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
-- Air cargo requests: the website's Air Cargo Order and Air Cargo Freight
-- forms. Customers never touch the table directly: the website calls
-- submit_cargo_request(), which checks the data and saves it. Only admins can
-- read, update or delete requests (in /admin/requests).
-- ---------------------------------------------------------------------------
create table if not exists public.cargo_requests (
  id bigint generated always as identity (start with 1001) primary key,
  kind text not null check (kind in ('order', 'freight')),   -- 'order' = buy and bring for me, 'freight' = ship my goods
  status text not null default 'new' check (status in ('new', 'in_progress', 'done', 'cancelled')),
  name text not null,
  phone text not null,
  email text not null,
  locale text not null default 'en',                          -- language the customer used: 'en' or 'sw'
  from_place text,                                            -- freight only
  to_place text,                                              -- freight only
  items jsonb not null default '[]',                          -- order: name, qty, link, photos; freight: description, pieces, length, width, height (cm), weight (kg per piece)
  photos text[] not null default '{}',                        -- every photo path in items, in the cargo-photos bucket
  notes text not null default '',
  admin_notes text not null default '',                       -- MTG's own notes, never shown to the customer
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists cargo_requests_created_idx on public.cargo_requests (created_at desc);
create index if not exists cargo_requests_status_idx on public.cargo_requests (status);

drop trigger if exists cargo_requests_touch on public.cargo_requests;
create trigger cargo_requests_touch before update on public.cargo_requests
  for each row execute function public.touch_updated_at();

alter table public.cargo_requests enable row level security;

drop policy if exists "admins read cargo requests" on public.cargo_requests;
create policy "admins read cargo requests" on public.cargo_requests
  for select to authenticated using (public.is_admin());

drop policy if exists "admins update cargo requests" on public.cargo_requests;
create policy "admins update cargo requests" on public.cargo_requests
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admins delete cargo requests" on public.cargo_requests;
create policy "admins delete cargo requests" on public.cargo_requests
  for delete to authenticated using (public.is_admin());

-- The one way in for customers. The website checks the form first; this checks
-- again (anyone can call it with the public key) and returns the request number.
create or replace function public.submit_cargo_request(
  p_kind text,
  p_name text,
  p_phone text,
  p_email text,
  p_locale text,
  p_from text,
  p_to text,
  p_items jsonb,
  p_notes text,
  p_photos text[]
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id bigint;
begin
  if p_kind is null or p_kind not in ('order', 'freight') then raise exception 'invalid kind'; end if;
  if char_length(coalesce(trim(p_name), '')) not between 2 and 120 then raise exception 'invalid name'; end if;
  if char_length(coalesce(trim(p_phone), '')) not between 7 and 30 then raise exception 'invalid phone'; end if;
  if char_length(coalesce(p_email, '')) > 200 or coalesce(p_email, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'invalid email';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array'
     or jsonb_array_length(p_items) not between 1 and 30
     or pg_column_size(p_items) > 30000 then
    raise exception 'invalid items';
  end if;
  if p_kind = 'freight' and (
       char_length(coalesce(trim(p_from), '')) not between 2 and 120
    or char_length(coalesce(trim(p_to), '')) not between 2 and 120) then
    raise exception 'invalid route';
  end if;
  if char_length(coalesce(p_notes, '')) > 2000 then raise exception 'invalid notes'; end if;
  if cardinality(coalesce(p_photos, '{}')) > 30
     or exists (select 1 from unnest(coalesce(p_photos, '{}')) as path
                where path !~ '^incoming/[0-9a-f-]{36}\.jpg$') then
    raise exception 'invalid photos';
  end if;

  -- A simple brake on floods: at most 5 requests per phone or email in 10 minutes.
  if (select count(*) from public.cargo_requests
      where created_at > now() - interval '10 minutes'
        and (phone = trim(p_phone) or lower(email) = lower(trim(p_email)))) >= 5 then
    raise exception 'too many requests';
  end if;

  insert into public.cargo_requests (kind, name, phone, email, locale, from_place, to_place, items, photos, notes)
  values (
    p_kind,
    trim(p_name),
    trim(p_phone),
    lower(trim(p_email)),
    case when p_locale = 'sw' then 'sw' else 'en' end,
    case when p_kind = 'freight' then trim(p_from) end,
    case when p_kind = 'freight' then trim(p_to) end,
    p_items,
    coalesce(p_photos, '{}'),
    coalesce(trim(p_notes), '')
  )
  returning id into new_id;

  return new_id;
end;
$$;

revoke execute on function public.submit_cargo_request(text, text, text, text, text, text, text, jsonb, text, text[]) from public;
grant execute on function public.submit_cargo_request(text, text, text, text, text, text, text, jsonb, text, text[]) to anon, authenticated;

grant select, update, delete on public.cargo_requests to authenticated;

-- Photos customers attach to an order (e.g. a screenshot of the product).
-- Private bucket: anyone can upload into incoming/, only admins can view or delete.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cargo-photos', 'cargo-photos', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

drop policy if exists "anyone uploads cargo photos" on storage.objects;
create policy "anyone uploads cargo photos" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'cargo-photos' and (storage.foldername(name))[1] = 'incoming');

drop policy if exists "admins read cargo photos" on storage.objects;
create policy "admins read cargo photos" on storage.objects
  for select to authenticated using (bucket_id = 'cargo-photos' and public.is_admin());

drop policy if exists "admins delete cargo photos" on storage.objects;
create policy "admins delete cargo photos" on storage.objects
  for delete to authenticated using (bucket_id = 'cargo-photos' and public.is_admin());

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
  ('Women''s Health', 'Afya ya Wanawake', 'womens-health', 'shop', 480),
  ('Air Cargo Freight', 'Usafirishaji wa Mizigo kwa Ndege', 'air-cargo-freight', 'logistics', 1000),
  ('Air Cargo Order', 'Kuagiza Bidhaa kwa Ndege', 'air-cargo-order', 'logistics', 1010)
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- After creating the owner's login (Authentication -> Users -> Add user),
-- make that account an admin by running (with the real email):
--
--   insert into public.admins (user_id)
--   select id from auth.users where email = 'owner@example.com';
-- ---------------------------------------------------------------------------
