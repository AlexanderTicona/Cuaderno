-- ============================================================================
-- Cuaderno TiQAL — Esquema opcional para sincronización privada en Supabase
-- Ejecutar en el SQL Editor de tu proyecto Supabase
-- ============================================================================

-- 1. Tabla principal de cuadernos (metadatos + escena JSON de Excalidraw)
create table if not exists public.notebooks (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  category text not null default 'Civil 3D',
  page_format text not null default 'A4',
  elements jsonb not null default '[]'::jsonb,
  app_state jsonb not null default '{}'::jsonb,
  file_ids text[] not null default '{}',
  page_count integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Seguridad a nivel de fila (RLS) — Acceso estricto para un solo usuario dueño
alter table public.notebooks enable row level security;

create policy "Solo el propietario puede ver sus cuadernos"
  on public.notebooks for select
  using (auth.uid() = user_id);

create policy "Solo el propietario puede insertar sus cuadernos"
  on public.notebooks for insert
  with check (auth.uid() = user_id);

create policy "Solo el propietario puede actualizar sus cuadernos"
  on public.notebooks for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Solo el propietario puede eliminar sus cuadernos"
  on public.notebooks for delete
  using (auth.uid() = user_id);

-- 3. Habilitar Realtime en la tabla notebooks
alter publication supabase_realtime add table public.notebooks;

-- 4. Bucket privado para imágenes/capturas de alta resolución (BinaryFiles)
insert into storage.buckets (id, name, public)
values ('cuaderno-assets', 'cuaderno-assets', false)
on conflict (id) do nothing;

create policy "Propietario puede subir assets"
  on storage.objects for insert
  with check (
    bucket_id = 'cuaderno-assets'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Propietario puede leer sus assets"
  on storage.objects for select
  using (
    bucket_id = 'cuaderno-assets'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Propietario puede actualizar sus assets"
  on storage.objects for update
  using (
    bucket_id = 'cuaderno-assets'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Propietario puede eliminar sus assets"
  on storage.objects for delete
  using (
    bucket_id = 'cuaderno-assets'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
