create table public.application_themes (
  id uuid primary key default gen_random_uuid(),
  tenant_key text not null default 'global',
  name text not null,
  slug text not null,
  description text,
  configuration jsonb not null,
  version integer not null default 1,
  is_active boolean not null default false,
  is_system boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint application_themes_tenant_key_format
    check (tenant_key ~ '^[a-z0-9][a-z0-9_-]{0,62}$'),
  constraint application_themes_name_length
    check (char_length(trim(name)) between 2 and 80),
  constraint application_themes_slug_format
    check (slug ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
  constraint application_themes_description_length
    check (description is null or char_length(description) <= 500),
  constraint application_themes_configuration_object
    check (jsonb_typeof(configuration) = 'object'),
  constraint application_themes_schema_version
    check (configuration ->> 'schemaVersion' = '2'),
  constraint application_themes_configuration_size
    check (octet_length(configuration::text) <= 524288),
  constraint application_themes_positive_version
    check (version > 0),
  unique (tenant_key, slug)
);

create unique index application_themes_one_active_per_tenant_idx
on public.application_themes (tenant_key)
where is_active;

create index application_themes_tenant_updated_idx
on public.application_themes (tenant_key, updated_at desc);

create table public.application_theme_versions (
  id bigint generated always as identity primary key,
  theme_id uuid not null
    references public.application_themes(id) on delete cascade,
  version integer not null,
  configuration jsonb not null,
  changed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint application_theme_versions_positive_version
    check (version > 0),
  constraint application_theme_versions_configuration_object
    check (jsonb_typeof(configuration) = 'object'),
  unique (theme_id, version)
);

create index application_theme_versions_theme_created_idx
on public.application_theme_versions (theme_id, created_at desc);

comment on table public.application_themes is
  'Versioned, tenant-ready application themes. Configuration contains validated design tokens and white-label branding.';

comment on table public.application_theme_versions is
  'Immutable snapshots used for theme backup, restore, and audit history.';

create or replace function public.set_application_theme_audit_fields()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_at = coalesce(new.created_at, now());
    new.created_by = coalesce(new.created_by, auth.uid());
  end if;

  new.updated_at = now();
  new.updated_by = auth.uid();
  return new;
end;
$$;

drop trigger if exists set_application_theme_audit_fields
on public.application_themes;
create trigger set_application_theme_audit_fields
before insert or update on public.application_themes
for each row execute function public.set_application_theme_audit_fields();

create or replace function private.application_theme_slug(theme_name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select left(
    trim(
      both '-'
      from regexp_replace(lower(trim(theme_name)), '[^a-z0-9]+', '-', 'g')
    ),
    64
  );
$$;

insert into public.application_themes (
  tenant_key,
  name,
  slug,
  description,
  configuration,
  version,
  is_active
)
select
  'global',
  'Application theme',
  'application-theme',
  'The active white-label application theme.',
  jsonb_build_object(
    'schemaVersion', 2,
    'basedOnPresetId',
      case
        when legacy.value ->> 'preset' in (
          'default',
          'modern',
          'corporate',
          'minimal'
        )
        then legacy.value ->> 'preset'
        else 'default'
      end,
    'branding',
      jsonb_build_object(
        'appName', 'Workspace',
        'websiteName', 'Workspace',
        'shortName', 'Workspace',
        'tagline', 'Command center',
        'logoUrl', null,
        'logoLightUrl', null,
        'logoDarkUrl', null,
        'faviconUrl', null
      )
  ),
  1,
  true
from (
  select coalesce(
    (
      select value
      from public.app_settings
      where key = 'theme'
    ),
    '{"preset":"default"}'::jsonb
  ) as value
) as legacy
where not exists (
  select 1
  from public.application_themes
  where tenant_key = 'global'
    and is_active
);

insert into public.application_theme_versions (
  theme_id,
  version,
  configuration,
  changed_by
)
select id, version, configuration, updated_by
from public.application_themes
on conflict (theme_id, version) do nothing;

create or replace function public.save_application_theme(
  theme_name text,
  theme_configuration jsonb,
  target_theme_id uuid default null,
  expected_version integer default null,
  theme_description text default null,
  activate_theme boolean default true,
  target_tenant_key text default 'global'
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  normalized_name text := trim(theme_name);
  normalized_tenant_key text := lower(trim(target_tenant_key));
  generated_slug text;
  saved_theme_id uuid;
  stored_version integer;
  next_version integer;
begin
  perform private.assert_authorized('theme.edit');

  if normalized_name is null
    or char_length(normalized_name) < 2
    or char_length(normalized_name) > 80
  then
    raise exception using
      errcode = '22023',
      message = 'Theme names must contain between 2 and 80 characters.';
  end if;

  if normalized_tenant_key is null
    or normalized_tenant_key !~ '^[a-z0-9][a-z0-9_-]{0,62}$'
  then
    raise exception using
      errcode = '22023',
      message = 'The theme tenant key is invalid.';
  end if;

  if theme_configuration is null
    or jsonb_typeof(theme_configuration) is distinct from 'object'
    or theme_configuration ->> 'schemaVersion' is distinct from '2'
    or octet_length(theme_configuration::text) > 524288
  then
    raise exception using
      errcode = '22023',
      message = 'The theme configuration is invalid or exceeds 512 KB.';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      'public.application_themes.' || normalized_tenant_key,
      0
    )
  );

  if target_theme_id is null then
    generated_slug := private.application_theme_slug(normalized_name);
    if generated_slug = '' then
      generated_slug := 'theme';
    end if;

    if exists (
      select 1
      from public.application_themes
      where tenant_key = normalized_tenant_key
        and slug = generated_slug
    ) then
      generated_slug :=
        left(generated_slug, 55) || '-' ||
        substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
    end if;

    insert into public.application_themes (
      tenant_key,
      name,
      slug,
      description,
      configuration,
      version,
      is_active,
      created_by,
      updated_by
    )
    values (
      normalized_tenant_key,
      normalized_name,
      generated_slug,
      nullif(trim(theme_description), ''),
      theme_configuration,
      1,
      false,
      caller_id,
      caller_id
    )
    returning id, version into saved_theme_id, next_version;
  else
    select version, version + 1
    into stored_version, next_version
    from public.application_themes
    where id = target_theme_id
      and tenant_key = normalized_tenant_key
    for update;

    if next_version is null then
      raise exception using errcode = 'P0002', message = 'Theme not found.';
    end if;

    if expected_version is not null and stored_version <> expected_version then
      raise exception using
        errcode = '40001',
        message = 'This theme changed after the editor was opened. Reload it before saving.';
    end if;

    update public.application_themes
    set
      name = normalized_name,
      description = nullif(trim(theme_description), ''),
      configuration = theme_configuration,
      version = next_version,
      updated_by = caller_id
    where id = target_theme_id
    returning id into saved_theme_id;
  end if;

  if activate_theme then
    update public.application_themes
    set is_active = false
    where tenant_key = normalized_tenant_key
      and is_active
      and id <> saved_theme_id;

    update public.application_themes
    set is_active = true
    where id = saved_theme_id;
  end if;

  insert into public.application_theme_versions (
    theme_id,
    version,
    configuration,
    changed_by
  )
  values (
    saved_theme_id,
    next_version,
    theme_configuration,
    caller_id
  );

  perform private.record_authorization_audit(
    'theme.save',
    'theme',
    saved_theme_id::text,
    jsonb_build_object(
      'tenantKey', normalized_tenant_key,
      'version', next_version,
      'activated', activate_theme
    )
  );

  return saved_theme_id;
end;
$$;

create or replace function public.activate_application_theme(
  target_theme_id uuid,
  target_tenant_key text default 'global'
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  normalized_tenant_key text := lower(trim(target_tenant_key));
begin
  perform private.assert_authorized('theme.edit');

  if normalized_tenant_key is null
    or normalized_tenant_key !~ '^[a-z0-9][a-z0-9_-]{0,62}$'
  then
    raise exception using
      errcode = '22023',
      message = 'The theme tenant key is invalid.';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      'public.application_themes.' || normalized_tenant_key,
      0
    )
  );

  if not exists (
    select 1
    from public.application_themes
    where id = target_theme_id
      and tenant_key = normalized_tenant_key
  ) then
    raise exception using errcode = 'P0002', message = 'Theme not found.';
  end if;

  update public.application_themes
  set is_active = false
  where tenant_key = normalized_tenant_key
    and is_active
    and id <> target_theme_id;

  update public.application_themes
  set is_active = true
  where id = target_theme_id
    and not is_active;

  perform private.record_authorization_audit(
    'theme.activate',
    'theme',
    target_theme_id::text,
    jsonb_build_object('tenantKey', normalized_tenant_key)
  );

  return true;
end;
$$;

create or replace function public.delete_application_theme(
  target_theme_id uuid
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  target_theme public.application_themes%rowtype;
begin
  perform private.assert_authorized('theme.edit');

  select *
  into target_theme
  from public.application_themes
  where id = target_theme_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'Theme not found.';
  end if;

  if target_theme.is_active then
    raise exception using
      errcode = '23514',
      message = 'Activate another theme before deleting this theme.';
  end if;

  if target_theme.is_system then
    raise exception using
      errcode = '42501',
      message = 'System themes cannot be deleted.';
  end if;

  perform private.record_authorization_audit(
    'theme.delete',
    'theme',
    target_theme_id::text,
    jsonb_build_object(
      'name', target_theme.name,
      'tenantKey', target_theme.tenant_key
    )
  );

  delete from public.application_themes where id = target_theme_id;
  return true;
end;
$$;

revoke all on function public.save_application_theme(
  text,
  jsonb,
  uuid,
  integer,
  text,
  boolean,
  text
) from public;
revoke all on function public.activate_application_theme(uuid, text)
from public;
revoke all on function public.delete_application_theme(uuid) from public;

grant execute on function public.save_application_theme(
  text,
  jsonb,
  uuid,
  integer,
  text,
  boolean,
  text
) to authenticated;
grant execute on function public.activate_application_theme(uuid, text)
to authenticated;
grant execute on function public.delete_application_theme(uuid)
to authenticated;

alter table public.application_themes enable row level security;
alter table public.application_theme_versions enable row level security;
alter table public.application_themes replica identity full;

revoke all on table public.application_themes
from public, anon, authenticated;
revoke all on table public.application_theme_versions
from public, anon, authenticated;
revoke all on sequence public.application_theme_versions_id_seq
from public, anon, authenticated;

grant select on table public.application_themes to anon, authenticated;
grant select on table public.application_theme_versions to authenticated;

create policy "Active application theme is publicly readable"
on public.application_themes
for select
to anon, authenticated
using (is_active);

create policy "Theme viewers can read all application themes"
on public.application_themes
for select
to authenticated
using ((select public.authorize('theme.view')));

create policy "Theme viewers can read application theme history"
on public.application_theme_versions
for select
to authenticated
using ((select public.authorize('theme.view')));

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'application-branding',
  'application-branding',
  true,
  5242880,
  array[
    'image/svg+xml',
    'image/png',
    'image/jpeg',
    'image/webp'
  ]
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Branding assets are publicly readable"
on storage.objects;
create policy "Branding assets are publicly readable"
on storage.objects
for select
to anon, authenticated
using (bucket_id = 'application-branding');

drop policy if exists "Theme editors can upload branding assets"
on storage.objects;
create policy "Theme editors can upload branding assets"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'application-branding'
  and (select public.authorize('theme.edit'))
);

drop policy if exists "Theme editors can update branding assets"
on storage.objects;
create policy "Theme editors can update branding assets"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'application-branding'
  and (select public.authorize('theme.edit'))
)
with check (
  bucket_id = 'application-branding'
  and (select public.authorize('theme.edit'))
);

drop policy if exists "Theme editors can delete branding assets"
on storage.objects;
create policy "Theme editors can delete branding assets"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'application-branding'
  and (select public.authorize('theme.edit'))
);

do $$
begin
  alter publication supabase_realtime
  add table public.application_themes;
exception
  when duplicate_object then null;
end;
$$;

notify pgrst, 'reload schema';
