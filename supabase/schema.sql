create table if not exists public.tgx_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.tgx_products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  image_path text not null,
  material text not null default '',
  width_mm numeric check (width_mm is null or width_mm >= 0),
  depth_mm numeric check (depth_mm is null or depth_mm >= 0),
  height_mm numeric check (height_mm is null or height_mm >= 0),
  price numeric check (price is null or price >= 0),
  description text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.tgx_settings (
  id text primary key check (id = 'main'),
  business_name text not null default 'TGX Wooding',
  hero_heading text not null default 'Furniture that feels like home.',
  hero_subtitle text not null default 'Thoughtfully designed wooden furniture, made for everyday comfort and lasting beauty.',
  hero_image_path text not null default 'assets/showroom-feature.jpg',
  contact_phone text not null default '',
  contact_whatsapp text not null default '',
  contact_email text not null default '',
  contact_address text not null default '',
  instagram_url text not null default '',
  updated_at timestamptz not null default now()
);

create or replace function public.is_tgx_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.tgx_admins
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_tgx_admin() from public;
grant execute on function public.is_tgx_admin() to anon, authenticated;

alter table public.tgx_admins enable row level security;
alter table public.tgx_products enable row level security;
alter table public.tgx_settings enable row level security;

grant select on public.tgx_products, public.tgx_settings to anon, authenticated;
grant insert, update, delete on public.tgx_products, public.tgx_settings to authenticated;

drop policy if exists "Public can view products" on public.tgx_products;
create policy "Public can view products"
on public.tgx_products for select to anon, authenticated
using (true);

drop policy if exists "Only TGX owner can add products" on public.tgx_products;
create policy "Only TGX owner can add products"
on public.tgx_products for insert to authenticated
with check ((select public.is_tgx_admin()));

drop policy if exists "Only TGX owner can edit products" on public.tgx_products;
create policy "Only TGX owner can edit products"
on public.tgx_products for update to authenticated
using ((select public.is_tgx_admin()))
with check ((select public.is_tgx_admin()));

drop policy if exists "Only TGX owner can remove products" on public.tgx_products;
create policy "Only TGX owner can remove products"
on public.tgx_products for delete to authenticated
using ((select public.is_tgx_admin()));

drop policy if exists "Public can view site settings" on public.tgx_settings;
create policy "Public can view site settings"
on public.tgx_settings for select to anon, authenticated
using (true);

drop policy if exists "Only TGX owner can edit site settings" on public.tgx_settings;
create policy "Only TGX owner can edit site settings"
on public.tgx_settings for update to authenticated
using ((select public.is_tgx_admin()))
with check ((select public.is_tgx_admin()));

insert into public.tgx_settings (id)
values ('main')
on conflict (id) do nothing;

insert into public.tgx_products (
  id, name, category, image_path, sort_order
)
values
  ('10000000-0000-4000-8000-000000000001', 'Glass-Door Cabinet', 'Storage', 'assets/product-01-cutout.png', 1),
  ('10000000-0000-4000-8000-000000000002', 'Mirror TV Unit', 'Living', 'assets/product-02-cutout.png', 2),
  ('10000000-0000-4000-8000-000000000003', 'Floral Carved Bed', 'Bedroom', 'assets/product-03-cutout.png', 3),
  ('10000000-0000-4000-8000-000000000004', 'Mirror Dressing Unit', 'Bedroom', 'assets/product-05-cutout.png', 4),
  ('10000000-0000-4000-8000-000000000005', 'Classic Carved Bed', 'Bedroom', 'assets/product-04-cutout.png', 5),
  ('10000000-0000-4000-8000-000000000006', 'Custom Bed Frame', 'Bedroom', 'assets/product-06-cutout.png', 6)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'tgx-products',
  'tgx-products',
  true,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view TGX product images" on storage.objects;
create policy "Public can view TGX product images"
on storage.objects for select to anon, authenticated
using (bucket_id = 'tgx-products');

drop policy if exists "Only TGX owner can upload product images" on storage.objects;
create policy "Only TGX owner can upload product images"
on storage.objects for insert to authenticated
with check (bucket_id = 'tgx-products' and (select public.is_tgx_admin()));

drop policy if exists "Only TGX owner can edit product images" on storage.objects;
create policy "Only TGX owner can edit product images"
on storage.objects for update to authenticated
using (bucket_id = 'tgx-products' and (select public.is_tgx_admin()))
with check (bucket_id = 'tgx-products' and (select public.is_tgx_admin()));

drop policy if exists "Only TGX owner can remove product images" on storage.objects;
create policy "Only TGX owner can remove product images"
on storage.objects for delete to authenticated
using (bucket_id = 'tgx-products' and (select public.is_tgx_admin()));
