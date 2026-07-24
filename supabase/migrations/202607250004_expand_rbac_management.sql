alter table public.roles
add column is_super_admin boolean not null default false,
add column is_default_eligible boolean not null default true;

create unique index roles_single_super_admin_idx
on public.roles ((is_super_admin))
where is_super_admin;

alter table public.roles
add constraint roles_name_length
check (char_length(trim(name)) between 2 and 80);

alter table public.permissions
add column module text,
add column action text,
add column sort_order integer not null default 100,
add column is_deprecated boolean not null default false;

update public.permissions
set
  module = split_part(slug, '.', 1),
  action = split_part(slug, '.', 2)
where module is null or action is null;

alter table public.permissions
alter column module set not null,
alter column action set not null;

alter table public.permissions
add constraint permissions_module_format
check (module ~ '^[a-z][a-z0-9_]*$'),
add constraint permissions_action_format
check (action ~ '^[a-z][a-z0-9_]*$'),
add constraint permissions_slug_matches_parts
check (slug = module || '.' || action),
add constraint permissions_name_length
check (char_length(trim(name)) between 2 and 100);

alter table public.role_permissions
add column granted_by uuid references auth.users(id) on delete set null;

create table public.authorization_audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  resource_type text not null,
  resource_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint authorization_audit_action_format
    check (action ~ '^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$'),
  constraint authorization_audit_resource_type_format
    check (resource_type ~ '^[a-z][a-z0-9_]*$')
);

create index authorization_audit_actor_created_idx
on public.authorization_audit_log (actor_id, created_at desc);

create index authorization_audit_resource_created_idx
on public.authorization_audit_log (resource_type, resource_id, created_at desc);

comment on table public.authorization_audit_log is
  'Immutable audit trail for successful role, permission, and assignment changes.';

insert into public.roles (
  slug,
  name,
  description,
  priority,
  is_system,
  is_default,
  is_super_admin
)
values (
  'super_admin',
  'Super Admin',
  'Unrestricted authorization administration and automatic access to every registered permission.',
  1000,
  true,
  false,
  true
)
on conflict (slug) do update
set
  name = excluded.name,
  description = excluded.description,
  priority = excluded.priority,
  is_system = true,
  is_default = false,
  is_super_admin = true,
  updated_at = now();

update public.roles
set is_default_eligible = false
where slug in ('super_admin', 'admin');

insert into public.permissions (
  slug,
  name,
  module,
  action,
  description,
  sort_order,
  is_system
)
values
  ('dashboard.view', 'View dashboard', 'dashboard', 'view', 'Open the workspace dashboard.', 10, true),
  ('profile.view', 'View profile', 'profile', 'view', 'Open the signed-in user profile.', 10, true),
  ('profile.edit', 'Edit profile', 'profile', 'edit', 'Update the signed-in user profile.', 20, true),
  ('projects.view', 'View projects', 'projects', 'view', 'Open projects and view project data.', 10, true),
  ('projects.create', 'Create projects', 'projects', 'create', 'Create new projects.', 20, true),
  ('projects.edit', 'Edit projects', 'projects', 'edit', 'Update existing projects.', 30, true),
  ('projects.delete', 'Delete projects', 'projects', 'delete', 'Permanently delete projects.', 40, true),
  ('teams.view', 'View teams', 'teams', 'view', 'Open teams and view membership.', 10, true),
  ('teams.create', 'Create teams', 'teams', 'create', 'Create teams and invitations.', 20, true),
  ('teams.edit', 'Edit teams', 'teams', 'edit', 'Update team information and membership.', 30, true),
  ('teams.delete', 'Delete teams', 'teams', 'delete', 'Permanently delete teams.', 40, true),
  ('users.view', 'View users', 'users', 'view', 'Search users and inspect their effective access.', 10, true),
  ('users.create', 'Create users', 'users', 'create', 'Create or invite users.', 20, true),
  ('users.edit', 'Edit users', 'users', 'edit', 'Update user administration data.', 30, true),
  ('users.delete', 'Delete users', 'users', 'delete', 'Delete or deactivate users.', 40, true),
  ('users.roles_assign', 'Assign user roles', 'users', 'roles_assign', 'Assign and revoke roles for users.', 50, true),
  ('roles.view', 'View roles', 'roles', 'view', 'Open role definitions and assignment counts.', 10, true),
  ('roles.create', 'Create roles', 'roles', 'create', 'Create and clone custom roles.', 20, true),
  ('roles.edit', 'Edit roles', 'roles', 'edit', 'Rename roles, update descriptions, and choose the default role.', 30, true),
  ('roles.delete', 'Delete roles', 'roles', 'delete', 'Delete eligible custom roles.', 40, true),
  ('roles.permissions_assign', 'Assign role permissions', 'roles', 'permissions_assign', 'Replace the permissions granted to a role.', 50, true),
  ('permissions.view', 'View permissions', 'permissions', 'view', 'Open the permission catalog.', 10, true),
  ('permissions.create', 'Create permissions', 'permissions', 'create', 'Register custom permissions.', 20, true),
  ('permissions.edit', 'Edit permissions', 'permissions', 'edit', 'Update custom permission presentation metadata.', 30, true),
  ('permissions.delete', 'Delete permissions', 'permissions', 'delete', 'Delete unused custom permissions.', 40, true),
  ('settings.view', 'View settings', 'settings', 'view', 'Open application and personal settings.', 10, true),
  ('settings.edit', 'Edit settings', 'settings', 'edit', 'Update application settings.', 20, true),
  ('inventory.view', 'View inventory', 'inventory', 'view', 'View inventory and stock levels.', 10, true),
  ('inventory.create', 'Create inventory', 'inventory', 'create', 'Add inventory records and stock.', 20, true),
  ('inventory.edit', 'Edit inventory', 'inventory', 'edit', 'Adjust inventory records and stock.', 30, true),
  ('inventory.delete', 'Delete inventory', 'inventory', 'delete', 'Delete inventory records.', 40, true),
  ('products.view', 'View products', 'products', 'view', 'View the product catalog.', 10, true),
  ('products.create', 'Create products', 'products', 'create', 'Create products.', 20, true),
  ('products.edit', 'Edit products', 'products', 'edit', 'Update products.', 30, true),
  ('products.delete', 'Delete products', 'products', 'delete', 'Delete products.', 40, true),
  ('reports.view', 'View reports', 'reports', 'view', 'View operational reports.', 10, true),
  ('reports.export', 'Export reports', 'reports', 'export', 'Export operational reports.', 20, true),
  ('sales.view', 'View sales', 'sales', 'view', 'View sales records.', 10, true),
  ('sales.create', 'Create sales', 'sales', 'create', 'Create sales transactions.', 20, true),
  ('sales.refund', 'Refund sales', 'sales', 'refund', 'Refund eligible sales transactions.', 30, true),
  ('theme.view', 'View theme settings', 'theme', 'view', 'View the shared application theme.', 10, true),
  ('theme.edit', 'Edit theme settings', 'theme', 'edit', 'Change the shared application theme.', 20, true),
  ('audit.view', 'View authorization audit log', 'audit', 'view', 'Inspect role and permission administration history.', 10, true)
on conflict (slug) do update
set
  name = excluded.name,
  module = excluded.module,
  action = excluded.action,
  description = excluded.description,
  sort_order = excluded.sort_order,
  is_system = true,
  is_deprecated = false,
  updated_at = now();

update public.permissions
set is_deprecated = true
where slug in (
  'users.manage',
  'roles.manage',
  'settings.manage',
  'inventory.manage',
  'sales.manage',
  'reports.manage',
  'products.manage'
);

create or replace function public.authorize(requested_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles as assignment
    join public.role_permissions as role_grant
      on role_grant.role_id = assignment.role_id
    join public.permissions as permission_row
      on permission_row.id = role_grant.permission_id
    where assignment.user_id = (select auth.uid())
      and permission_row.slug = lower(requested_permission)
      and not permission_row.is_deprecated
  );
$$;

-- Super Admin always receives every current permission. Admin receives the
-- complete active catalog at migration time; future permissions can be granted
-- through the role editor without changing application code.
insert into public.role_permissions (role_id, permission_id)
select role_row.id, permission_row.id
from public.roles as role_row
cross join public.permissions as permission_row
where role_row.slug in ('super_admin', 'admin')
  and not permission_row.is_deprecated
on conflict (role_id, permission_id) do nothing;

insert into public.role_permissions (role_id, permission_id)
select role_row.id, permission_row.id
from public.roles as role_row
join public.permissions as permission_row
  on permission_row.slug = any (
    case role_row.slug
      when 'manager' then array[
        'dashboard.view',
        'profile.view',
        'profile.edit',
        'projects.view',
        'projects.create',
        'projects.edit',
        'teams.view',
        'teams.edit',
        'settings.view',
        'theme.view'
      ]::text[]
      when 'staff' then array[
        'dashboard.view',
        'profile.view',
        'profile.edit',
        'projects.view',
        'teams.view',
        'settings.view',
        'theme.view'
      ]::text[]
      when 'user' then array[
        'dashboard.view',
        'profile.view',
        'profile.edit',
        'projects.view',
        'teams.view',
        'settings.view',
        'theme.view'
      ]::text[]
      else array[]::text[]
    end
  )
where role_row.slug in ('manager', 'staff', 'user')
on conflict (role_id, permission_id) do nothing;

-- Preserve the original administrator accounts as unrestricted Super Admins.
insert into public.user_roles (user_id, role_id)
select assignment.user_id, super_admin_role.id
from public.user_roles as assignment
join public.roles as assigned_role on assigned_role.id = assignment.role_id
cross join public.roles as super_admin_role
where assigned_role.slug = 'admin'
  and super_admin_role.is_super_admin
on conflict (user_id, role_id) do nothing;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.assert_authorized(
  requested_permission text
)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.authorize(requested_permission) then
    raise exception using
      errcode = '42501',
      message = 'Forbidden: missing required permission ' || requested_permission;
  end if;
end;
$$;

create or replace function public.current_user_is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles as assignment
    join public.roles as role_row on role_row.id = assignment.role_id
    where assignment.user_id = (select auth.uid())
      and role_row.is_super_admin
  );
$$;

create or replace function private.record_authorization_audit(
  audit_action text,
  audit_resource_type text,
  audit_resource_id text,
  audit_metadata jsonb default '{}'::jsonb
)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  insert into public.authorization_audit_log (
    actor_id,
    action,
    resource_type,
    resource_id,
    metadata
  )
  values (
    (select auth.uid()),
    audit_action,
    audit_resource_type,
    audit_resource_id,
    coalesce(audit_metadata, '{}'::jsonb)
  );
$$;

revoke all on function private.assert_authorized(text) from public;
revoke all on function private.record_authorization_audit(text, text, text, jsonb) from public;
revoke all on function public.current_user_is_super_admin() from public;
grant execute on function public.current_user_is_super_admin() to authenticated;

create or replace function public.grant_new_permission_to_super_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.role_permissions (role_id, permission_id)
  select role_row.id, new.id
  from public.roles as role_row
  where role_row.is_super_admin
  on conflict (role_id, permission_id) do nothing;

  return new;
end;
$$;

revoke all on function public.grant_new_permission_to_super_admin() from public;

drop trigger if exists grant_new_permission_to_super_admin
on public.permissions;
create trigger grant_new_permission_to_super_admin
after insert on public.permissions
for each row execute function public.grant_new_permission_to_super_admin();

create or replace function public.protect_system_role()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and old.is_system then
    raise exception 'System roles cannot be deleted.';
  end if;

  if tg_op = 'UPDATE'
    and (
      new.is_system is distinct from old.is_system
      or new.is_super_admin is distinct from old.is_super_admin
      or (old.is_system and new.slug is distinct from old.slug)
    )
  then
    raise exception 'Role system flags and system role slugs cannot be changed.';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;

  return new;
end;
$$;

create or replace function public.protect_admin_system_permissions()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if pg_trigger_depth() > 1 then
    return old;
  end if;

  if exists (
    select 1
    from public.roles as role_row
    join public.permissions as permission_row
      on permission_row.id = old.permission_id
    where role_row.id = old.role_id
      and role_row.is_super_admin
  ) then
    raise exception 'Permissions cannot be revoked from the Super Admin role.';
  end if;

  return old;
end;
$$;

create or replace function public.prevent_invalid_user_role_removal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  removed_role_is_super_admin boolean;
  removed_role_is_administrative boolean;
  user_retains_administration boolean;
begin
  -- Cascading deletion from auth.users must be allowed to clean up assignments.
  if not exists (select 1 from auth.users where id = old.user_id) then
    return old;
  end if;

  if not exists (
    select 1
    from public.user_roles as other_assignment
    where other_assignment.user_id = old.user_id
      and other_assignment.role_id <> old.role_id
  ) then
    raise exception 'Every authenticated user must retain at least one role.';
  end if;

  select
    role_row.is_super_admin,
    exists (
      select 1
      from public.role_permissions as grant_row
      join public.permissions as permission_row
        on permission_row.id = grant_row.permission_id
      where grant_row.role_id = old.role_id
        and permission_row.slug in ('roles.edit', 'users.roles_assign')
    )
  into
    removed_role_is_super_admin,
    removed_role_is_administrative
  from public.roles as role_row
  where role_row.id = old.role_id;

  if removed_role_is_super_admin
    and not exists (
      select 1
      from public.user_roles as other_assignment
      join public.roles as role_row on role_row.id = other_assignment.role_id
      where role_row.is_super_admin
        and other_assignment.user_id <> old.user_id
    )
  then
    raise exception 'The final Super Admin assignment cannot be removed.';
  end if;

  if removed_role_is_administrative then
    select exists (
      select 1
      from public.user_roles as other_assignment
      join public.role_permissions as grant_row
        on grant_row.role_id = other_assignment.role_id
      join public.permissions as permission_row
        on permission_row.id = grant_row.permission_id
      where other_assignment.user_id = old.user_id
        and other_assignment.role_id <> old.role_id
        and permission_row.slug in ('roles.edit', 'users.roles_assign')
    )
    into user_retains_administration;

    if old.user_id = auth.uid() and not user_retains_administration then
      raise exception 'You cannot remove your own final administrative access.';
    end if;

    if not user_retains_administration
      and not exists (
        select 1
        from public.user_roles as other_assignment
        join public.role_permissions as grant_row
          on grant_row.role_id = other_assignment.role_id
        join public.permissions as permission_row
          on permission_row.id = grant_row.permission_id
        where other_assignment.user_id <> old.user_id
          and permission_row.slug in ('roles.edit', 'users.roles_assign')
      )
    then
      raise exception 'The final administrative role assignment cannot be removed.';
    end if;
  end if;

  return old;
end;
$$;

create or replace function public.bootstrap_current_user_as_admin()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  auth_user_count bigint;
begin
  if caller_id is null then
    return false;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('public.rbac.bootstrap_super_admin', 0)
  );

  if exists (
    select 1
    from public.user_roles as assignment
    join public.roles as role_row on role_row.id = assignment.role_id
    where role_row.is_super_admin
  ) then
    return public.current_user_is_super_admin();
  end if;

  select count(*) into auth_user_count from auth.users;
  if auth_user_count <> 1 then
    return false;
  end if;

  if not exists (select 1 from auth.users where id = caller_id) then
    return false;
  end if;

  insert into public.user_roles (user_id, role_id, assigned_by)
  select caller_id, role_row.id, caller_id
  from public.roles as role_row
  where role_row.is_super_admin
  on conflict (user_id, role_id) do nothing;

  return true;
end;
$$;

create or replace function public.bootstrap_admin_by_user_id(target_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from auth.users where id = target_user_id) then
    raise exception 'The requested Auth user does not exist.';
  end if;

  insert into public.user_roles (user_id, role_id)
  select target_user_id, role_row.id
  from public.roles as role_row
  where role_row.is_default or role_row.is_super_admin
  on conflict (user_id, role_id) do nothing;

  return true;
end;
$$;

revoke all on function public.bootstrap_current_user_as_admin() from public;
revoke all on function public.bootstrap_admin_by_user_id(uuid) from public;
grant execute on function public.bootstrap_admin_by_user_id(uuid) to service_role;

create or replace function public.get_my_authorization()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'roles',
    coalesce(
      (
        select jsonb_agg(role_list.slug order by role_list.priority desc, role_list.slug)
        from (
          select distinct role_row.slug, role_row.priority
          from public.user_roles as assignment
          join public.roles as role_row on role_row.id = assignment.role_id
          where assignment.user_id = (select auth.uid())
        ) as role_list
      ),
      '[]'::jsonb
    ),
    'permissions',
    coalesce(
      (
        select jsonb_agg(permission_list.slug order by permission_list.slug)
        from (
          select distinct permission_row.slug
          from public.user_roles as assignment
          join public.role_permissions as role_grant
            on role_grant.role_id = assignment.role_id
          join public.permissions as permission_row
            on permission_row.id = role_grant.permission_id
          where assignment.user_id = (select auth.uid())
            and not permission_row.is_deprecated
        ) as permission_list
      ),
      '[]'::jsonb
    )
  );
$$;

create or replace function public.list_roles_for_administration()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (
    public.authorize('roles.view')
    or public.authorize('users.roles_assign')
  ) then
    raise exception using
      errcode = '42501',
      message = 'Forbidden: missing permission roles.view';
  end if;

  return coalesce(
    (
      select jsonb_agg(
        jsonb_build_object(
          'id', role_row.id,
          'slug', role_row.slug,
          'name', role_row.name,
          'description', role_row.description,
          'isSystem', role_row.is_system,
          'isSuperAdmin', role_row.is_super_admin,
          'isDefault', role_row.is_default,
          'isDefaultEligible', role_row.is_default_eligible,
          'priority', role_row.priority,
          'createdAt', role_row.created_at,
          'updatedAt', role_row.updated_at,
          'userCount', (
            select count(*)
            from public.user_roles as assignment
            where assignment.role_id = role_row.id
          ),
          'permissionSlugs', coalesce(
            (
              select jsonb_agg(permission_row.slug order by permission_row.module, permission_row.sort_order, permission_row.slug)
              from public.role_permissions as grant_row
              join public.permissions as permission_row
                on permission_row.id = grant_row.permission_id
              where grant_row.role_id = role_row.id
                and not permission_row.is_deprecated
            ),
            '[]'::jsonb
          )
        )
        order by role_row.priority desc, role_row.name
      )
      from public.roles as role_row
    ),
    '[]'::jsonb
  );
end;
$$;

create or replace function public.list_permissions_for_administration()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (
    public.authorize('permissions.view')
    or public.authorize('roles.view')
  ) then
    raise exception using
      errcode = '42501',
      message = 'Forbidden: missing permission permissions.view';
  end if;

  return coalesce(
    (
      select jsonb_agg(
        jsonb_build_object(
          'id', permission_row.id,
          'slug', permission_row.slug,
          'name', permission_row.name,
          'module', permission_row.module,
          'action', permission_row.action,
          'description', permission_row.description,
          'sortOrder', permission_row.sort_order,
          'isSystem', permission_row.is_system,
          'roleCount', (
            select count(*)
            from public.role_permissions as grant_row
            where grant_row.permission_id = permission_row.id
          ),
          'createdAt', permission_row.created_at,
          'updatedAt', permission_row.updated_at
        )
        order by permission_row.module, permission_row.sort_order, permission_row.slug
      )
      from public.permissions as permission_row
      where not permission_row.is_deprecated
    ),
    '[]'::jsonb
  );
end;
$$;

create or replace function public.list_users_for_administration(
  search_query text default null,
  page_size integer default 25,
  page_offset integer default 0,
  role_slug_filter text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  normalized_search text := nullif(trim(search_query), '');
  normalized_role_slug text := nullif(lower(trim(role_slug_filter)), '');
  safe_page_size integer := greatest(1, least(coalesce(page_size, 25), 100));
  safe_page_offset integer := greatest(0, coalesce(page_offset, 0));
begin
  perform private.assert_authorized('users.view');

  return jsonb_build_object(
    'total',
    (
      select count(*)
      from auth.users as auth_user
      where (
        normalized_search is null
        or coalesce(auth_user.email, '') ilike '%' || normalized_search || '%'
        or coalesce(auth_user.raw_user_meta_data ->> 'full_name', '') ilike '%' || normalized_search || '%'
        or auth_user.id::text ilike '%' || normalized_search || '%'
      )
      and (
        normalized_role_slug is null
        or exists (
          select 1
          from public.user_roles as assignment
          join public.roles as role_row on role_row.id = assignment.role_id
          where assignment.user_id = auth_user.id
            and role_row.slug = normalized_role_slug
        )
      )
    ),
    'items',
    coalesce(
      (
        select jsonb_agg(user_item.payload order by user_item.email, user_item.user_id)
        from (
          select
            auth_user.id as user_id,
            coalesce(auth_user.email, '') as email,
            jsonb_build_object(
              'id', auth_user.id,
              'email', auth_user.email,
              'displayName', coalesce(
                nullif(trim(auth_user.raw_user_meta_data ->> 'full_name'), ''),
                nullif(split_part(coalesce(auth_user.email, ''), '@', 1), ''),
                'Workspace member'
              ),
              'createdAt', auth_user.created_at,
              'lastSignInAt', auth_user.last_sign_in_at,
              'emailConfirmed', auth_user.email_confirmed_at is not null,
              'roles', coalesce(
                (
                  select jsonb_agg(
                    jsonb_build_object(
                      'id', role_row.id,
                      'slug', role_row.slug,
                      'name', role_row.name,
                      'isSuperAdmin', role_row.is_super_admin
                    )
                    order by role_row.priority desc, role_row.name
                  )
                  from public.user_roles as assignment
                  join public.roles as role_row on role_row.id = assignment.role_id
                  where assignment.user_id = auth_user.id
                ),
                '[]'::jsonb
              ),
              'permissionSlugs', coalesce(
                (
                  select jsonb_agg(permission_list.slug order by permission_list.slug)
                  from (
                    select distinct permission_row.slug
                    from public.user_roles as assignment
                    join public.role_permissions as grant_row
                      on grant_row.role_id = assignment.role_id
                    join public.permissions as permission_row
                      on permission_row.id = grant_row.permission_id
                    where assignment.user_id = auth_user.id
                      and not permission_row.is_deprecated
                  ) as permission_list
                ),
                '[]'::jsonb
              )
            ) as payload
          from auth.users as auth_user
          where (
            normalized_search is null
            or coalesce(auth_user.email, '') ilike '%' || normalized_search || '%'
            or coalesce(auth_user.raw_user_meta_data ->> 'full_name', '') ilike '%' || normalized_search || '%'
            or auth_user.id::text ilike '%' || normalized_search || '%'
          )
          and (
            normalized_role_slug is null
            or exists (
              select 1
              from public.user_roles as assignment
              join public.roles as role_row on role_row.id = assignment.role_id
              where assignment.user_id = auth_user.id
                and role_row.slug = normalized_role_slug
            )
          )
          order by coalesce(auth_user.email, ''), auth_user.id
          limit safe_page_size
          offset safe_page_offset
        ) as user_item
      ),
      '[]'::jsonb
    )
  );
end;
$$;

create or replace function public.list_authorization_audit_log(
  page_size integer default 50,
  page_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  safe_page_size integer := greatest(1, least(coalesce(page_size, 50), 100));
  safe_page_offset integer := greatest(0, coalesce(page_offset, 0));
begin
  perform private.assert_authorized('audit.view');

  return jsonb_build_object(
    'total', (select count(*) from public.authorization_audit_log),
    'items', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', audit_row.id,
            'actorId', audit_row.actor_id,
            'actorEmail', auth_user.email,
            'action', audit_row.action,
            'resourceType', audit_row.resource_type,
            'resourceId', audit_row.resource_id,
            'metadata', audit_row.metadata,
            'createdAt', audit_row.created_at
          )
          order by audit_row.created_at desc, audit_row.id desc
        )
        from (
          select *
          from public.authorization_audit_log
          order by created_at desc, id desc
          limit safe_page_size
          offset safe_page_offset
        ) as audit_row
        left join auth.users as auth_user on auth_user.id = audit_row.actor_id
      ),
      '[]'::jsonb
    )
  );
end;
$$;

revoke all on function public.list_roles_for_administration() from public;
revoke all on function public.list_permissions_for_administration() from public;
revoke all on function public.list_users_for_administration(text, integer, integer, text) from public;
revoke all on function public.list_authorization_audit_log(integer, integer) from public;
grant execute on function public.list_roles_for_administration() to authenticated;
grant execute on function public.list_permissions_for_administration() to authenticated;
grant execute on function public.list_users_for_administration(text, integer, integer, text) to authenticated;
grant execute on function public.list_authorization_audit_log(integer, integer) to authenticated;

create or replace function private.next_role_slug(role_name text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  base_slug text;
  candidate text;
  suffix integer := 1;
begin
  base_slug := trim(
    both '_'
    from regexp_replace(lower(trim(role_name)), '[^a-z0-9]+', '_', 'g')
  );

  if base_slug = '' or base_slug !~ '^[a-z]' then
    base_slug := 'role_' || base_slug;
  end if;

  base_slug := left(base_slug, 48);
  candidate := base_slug;

  while exists (select 1 from public.roles where slug = candidate) loop
    suffix := suffix + 1;
    candidate := left(base_slug, 42) || '_' || suffix::text;
  end loop;

  return candidate;
end;
$$;

create or replace function private.assert_permission_slugs(
  requested_slugs text[]
)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
    from unnest(coalesce(requested_slugs, array[]::text[])) as requested(slug)
    left join public.permissions as permission_row
      on permission_row.slug = requested.slug
      and not permission_row.is_deprecated
    where requested.slug is null
      or permission_row.id is null
  ) then
    raise exception using
      errcode = '22023',
      message = 'One or more requested permissions do not exist or are deprecated.';
  end if;
end;
$$;

create or replace function private.assert_role_delegation_ceiling(
  target_role_id bigint
)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if public.current_user_is_super_admin() then
    return;
  end if;

  if exists (
    select 1
    from public.roles
    where id = target_role_id
      and is_super_admin
  ) then
    raise exception using
      errcode = '42501',
      message = 'Only a Super Admin can manage the Super Admin role.';
  end if;

  if exists (
    select 1
    from public.role_permissions as target_grant
    where target_grant.role_id = target_role_id
      and not exists (
        select 1
        from public.user_roles as caller_role
        join public.role_permissions as caller_grant
          on caller_grant.role_id = caller_role.role_id
        where caller_role.user_id = auth.uid()
          and caller_grant.permission_id = target_grant.permission_id
      )
  ) then
    raise exception using
      errcode = '42501',
      message = 'You cannot manage a role with permissions that you do not possess.';
  end if;
end;
$$;

create or replace function private.assert_permission_delegation_ceiling(
  target_permission_id bigint
)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if public.current_user_is_super_admin() then
    return;
  end if;

  if not exists (
    select 1
    from public.user_roles as caller_role
    join public.role_permissions as caller_grant
      on caller_grant.role_id = caller_role.role_id
    where caller_role.user_id = auth.uid()
      and caller_grant.permission_id = target_permission_id
  ) then
    raise exception using
      errcode = '42501',
      message = 'You cannot manage a permission that you do not possess.';
  end if;
end;
$$;

create or replace function private.replace_role_permissions_unchecked(
  target_role_id bigint,
  requested_slugs text[]
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  role_currently_administrative boolean;
  role_will_be_administrative boolean;
begin
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('public.rbac.authorization_topology', 0)
  );

  perform private.assert_permission_slugs(requested_slugs);
  perform private.assert_role_delegation_ceiling(target_role_id);

  if exists (
    select 1
    from public.roles
    where id = target_role_id
      and is_super_admin
  ) then
    raise exception 'Super Admin permissions are managed automatically.';
  end if;

  -- Delegated administrators may only grant permissions they already hold.
  -- This closes both direct self-escalation and the two-step variant where a
  -- caller first enriches another role and then assigns that role.
  if not public.current_user_is_super_admin()
    and exists (
      select 1
      from public.permissions as requested_permission
      where requested_permission.slug = any (
        coalesce(requested_slugs, array[]::text[])
      )
        and not exists (
          select 1
          from public.user_roles as caller_role
          join public.role_permissions as caller_grant
            on caller_grant.role_id = caller_role.role_id
          where caller_role.user_id = auth.uid()
            and caller_grant.permission_id = requested_permission.id
        )
    )
  then
    raise exception using
      errcode = '42501',
      message = 'You cannot grant permissions that you do not possess.';
  end if;

  select exists (
    select 1
    from public.role_permissions as grant_row
    join public.permissions as permission_row
      on permission_row.id = grant_row.permission_id
    where grant_row.role_id = target_role_id
      and permission_row.slug in ('roles.edit', 'users.roles_assign')
  )
  into role_currently_administrative;

  select exists (
    select 1
    from public.permissions as permission_row
    where permission_row.slug = any (
      coalesce(requested_slugs, array[]::text[])
    )
      and permission_row.slug in ('roles.edit', 'users.roles_assign')
  )
  into role_will_be_administrative;

  if role_currently_administrative and not role_will_be_administrative then
    if exists (
      select 1
      from public.user_roles
      where user_id = auth.uid()
        and role_id = target_role_id
    )
      and not exists (
        select 1
        from public.user_roles as caller_role
        join public.role_permissions as caller_grant
          on caller_grant.role_id = caller_role.role_id
        join public.permissions as caller_permission
          on caller_permission.id = caller_grant.permission_id
        where caller_role.user_id = auth.uid()
          and caller_role.role_id <> target_role_id
          and caller_permission.slug in ('roles.edit', 'users.roles_assign')
      )
    then
      raise exception 'You cannot remove your own final administrative access.';
    end if;

    if not exists (
      select 1
      from public.user_roles as assignment
      join public.role_permissions as other_grant
        on other_grant.role_id = assignment.role_id
      join public.permissions as other_permission
        on other_permission.id = other_grant.permission_id
      where assignment.role_id <> target_role_id
        and other_permission.slug in ('roles.edit', 'users.roles_assign')
    ) then
      raise exception 'The final administrative permissions cannot be removed.';
    end if;
  end if;

  delete from public.role_permissions as grant_row
  where grant_row.role_id = target_role_id
    and not exists (
      select 1
      from public.permissions as permission_row
      where permission_row.id = grant_row.permission_id
        and permission_row.slug = any (
          coalesce(requested_slugs, array[]::text[])
        )
    );

  insert into public.role_permissions (
    role_id,
    permission_id,
    granted_by
  )
  select
    target_role_id,
    permission_row.id,
    auth.uid()
  from public.permissions as permission_row
  where permission_row.slug = any (
    coalesce(requested_slugs, array[]::text[])
  )
  on conflict (role_id, permission_id) do update
  set granted_by = excluded.granted_by;
end;
$$;

revoke all on function private.next_role_slug(text) from public;
revoke all on function private.assert_permission_slugs(text[]) from public;
revoke all on function private.assert_role_delegation_ceiling(bigint) from public;
revoke all on function private.assert_permission_delegation_ceiling(bigint) from public;
revoke all on function private.replace_role_permissions_unchecked(bigint, text[]) from public;

create or replace function public.create_authorization_role(
  role_name text,
  role_description text default null,
  permission_slugs text[] default array[]::text[]
)
returns bigint
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  created_role_id bigint;
  normalized_name text := trim(role_name);
begin
  perform private.assert_authorized('roles.create');

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('public.rbac.create_role', 0)
  );

  if permission_slugs is not null and cardinality(permission_slugs) > 0 then
    perform private.assert_authorized('roles.permissions_assign');
  end if;

  if char_length(normalized_name) < 2 or char_length(normalized_name) > 80 then
    raise exception using
      errcode = '22023',
      message = 'Role names must contain between 2 and 80 characters.';
  end if;

  insert into public.roles (
    slug,
    name,
    description,
    priority,
    is_system,
    is_default,
    is_super_admin
  )
  values (
    private.next_role_slug(normalized_name),
    normalized_name,
    nullif(trim(role_description), ''),
    20,
    false,
    false,
    false
  )
  returning id into created_role_id;

  perform private.replace_role_permissions_unchecked(
    created_role_id,
    coalesce(permission_slugs, array[]::text[])
  );

  perform private.record_authorization_audit(
    'roles.create',
    'role',
    created_role_id::text,
    jsonb_build_object(
      'name', normalized_name,
      'permissionSlugs', coalesce(to_jsonb(permission_slugs), '[]'::jsonb)
    )
  );

  return created_role_id;
end;
$$;

create or replace function public.update_authorization_role(
  target_role_id bigint,
  role_name text,
  role_description text default null
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  normalized_name text := trim(role_name);
  previous_name text;
begin
  perform private.assert_authorized('roles.edit');

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('public.rbac.role_edit', 0)
  );

  if char_length(normalized_name) < 2 or char_length(normalized_name) > 80 then
    raise exception using
      errcode = '22023',
      message = 'Role names must contain between 2 and 80 characters.';
  end if;

  select name
  into previous_name
  from public.roles
  where id = target_role_id
  for update;

  if previous_name is null then
    raise exception using errcode = 'P0002', message = 'Role not found.';
  end if;

  perform private.assert_role_delegation_ceiling(target_role_id);

  if exists (
    select 1
    from public.roles
    where id = target_role_id
      and is_super_admin
  ) and not public.current_user_is_super_admin() then
    raise exception using
      errcode = '42501',
      message = 'Only a Super Admin can edit the Super Admin role.';
  end if;

  update public.roles
  set
    name = normalized_name,
    description = nullif(trim(role_description), '')
  where id = target_role_id;

  perform private.record_authorization_audit(
    'roles.edit',
    'role',
    target_role_id::text,
    jsonb_build_object(
      'previousName', previous_name,
      'name', normalized_name
    )
  );

  return true;
end;
$$;

create or replace function public.replace_authorization_role_permissions(
  target_role_id bigint,
  permission_slugs text[]
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.assert_authorized('roles.permissions_assign');

  if not exists (select 1 from public.roles where id = target_role_id) then
    raise exception using errcode = 'P0002', message = 'Role not found.';
  end if;

  perform private.replace_role_permissions_unchecked(
    target_role_id,
    coalesce(permission_slugs, array[]::text[])
  );

  perform private.record_authorization_audit(
    'roles.permissions_assign',
    'role',
    target_role_id::text,
    jsonb_build_object(
      'permissionSlugs',
      coalesce(to_jsonb(permission_slugs), '[]'::jsonb)
    )
  );

  return true;
end;
$$;

create or replace function public.update_authorization_role_access(
  target_role_id bigint,
  role_name text,
  role_description text,
  permission_slugs text[]
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.assert_authorized('roles.edit');
  perform private.assert_authorized('roles.permissions_assign');

  perform public.update_authorization_role(
    target_role_id,
    role_name,
    role_description
  );
  perform public.replace_authorization_role_permissions(
    target_role_id,
    permission_slugs
  );

  return true;
end;
$$;

create or replace function public.clone_authorization_role(
  source_role_id bigint,
  cloned_role_name text
)
returns bigint
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  source_description text;
  source_permissions text[];
  created_role_id bigint;
begin
  perform private.assert_authorized('roles.create');
  perform private.assert_authorized('roles.permissions_assign');

  select
    role_row.description,
    coalesce(
      array_agg(permission_row.slug order by permission_row.slug)
        filter (where permission_row.slug is not null and not permission_row.is_deprecated),
      array[]::text[]
    )
  into source_description, source_permissions
  from public.roles as role_row
  left join public.role_permissions as grant_row
    on grant_row.role_id = role_row.id
  left join public.permissions as permission_row
    on permission_row.id = grant_row.permission_id
  where role_row.id = source_role_id
  group by role_row.id;

  if not found then
    raise exception using errcode = 'P0002', message = 'Source role not found.';
  end if;

  perform private.assert_role_delegation_ceiling(source_role_id);

  if exists (
    select 1
    from public.roles
    where id = source_role_id
      and is_super_admin
  ) and not public.current_user_is_super_admin() then
    raise exception using
      errcode = '42501',
      message = 'Only a Super Admin can clone the Super Admin role.';
  end if;

  created_role_id := public.create_authorization_role(
    cloned_role_name,
    source_description,
    source_permissions
  );

  perform private.record_authorization_audit(
    'roles.clone',
    'role',
    created_role_id::text,
    jsonb_build_object('sourceRoleId', source_role_id)
  );

  return created_role_id;
end;
$$;

create or replace function public.delete_authorization_role(
  target_role_id bigint
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  target_role public.roles%rowtype;
  assignment_count bigint;
begin
  perform private.assert_authorized('roles.delete');

  select *
  into target_role
  from public.roles
  where id = target_role_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'Role not found.';
  end if;

  if target_role.is_system or target_role.is_super_admin then
    raise exception using
      errcode = '42501',
      message = 'System roles cannot be deleted.';
  end if;

  perform private.assert_role_delegation_ceiling(target_role_id);

  if target_role.is_default then
    raise exception using
      errcode = '23514',
      message = 'Choose another default role before deleting this role.';
  end if;

  select count(*)
  into assignment_count
  from public.user_roles
  where role_id = target_role_id;

  if assignment_count > 0 then
    raise exception using
      errcode = '23503',
      message = 'Remove all user assignments before deleting this role.';
  end if;

  perform private.record_authorization_audit(
    'roles.delete',
    'role',
    target_role_id::text,
    jsonb_build_object('name', target_role.name, 'slug', target_role.slug)
  );

  delete from public.roles where id = target_role_id;
  return true;
end;
$$;

create or replace function public.set_default_authorization_role(
  target_role_id bigint
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  target_name text;
begin
  perform private.assert_authorized('roles.edit');

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('public.rbac.default_role', 0)
  );

  select name
  into target_name
  from public.roles
  where id = target_role_id
    and not is_super_admin
    and is_default_eligible
  for update;

  if target_name is null then
    raise exception using
      errcode = '22023',
      message = 'The requested role cannot be used as the default.';
  end if;

  perform private.assert_role_delegation_ceiling(target_role_id);

  update public.roles
  set is_default = false
  where is_default
    and id <> target_role_id;

  update public.roles
  set is_default = true
  where id = target_role_id;

  perform private.record_authorization_audit(
    'roles.default',
    'role',
    target_role_id::text,
    jsonb_build_object('name', target_name)
  );

  return true;
end;
$$;

create or replace function public.replace_user_authorization_roles(
  target_user_id uuid,
  role_ids bigint[]
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  normalized_role_ids bigint[];
  desired_has_administration boolean;
  current_has_administration boolean;
begin
  perform private.assert_authorized('users.roles_assign');

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('public.rbac.authorization_topology', 0)
  );

  normalized_role_ids := array(
    select distinct requested_role_id
    from unnest(coalesce(role_ids, array[]::bigint[])) as requested(requested_role_id)
    where requested_role_id is not null
    order by requested_role_id
  );

  if cardinality(normalized_role_ids) = 0 then
    raise exception using
      errcode = '23514',
      message = 'Every user must retain at least one role.';
  end if;

  if not exists (select 1 from auth.users where id = target_user_id) then
    raise exception using errcode = 'P0002', message = 'User not found.';
  end if;

  if (
    select count(*)
    from public.roles
    where id = any (normalized_role_ids)
  ) <> cardinality(normalized_role_ids) then
    raise exception using
      errcode = '22023',
      message = 'One or more requested roles do not exist.';
  end if;

  if not public.current_user_is_super_admin() then
    if exists (
      select 1
      from public.user_roles as target_assignment
      join public.roles as target_role
        on target_role.id = target_assignment.role_id
      where target_assignment.user_id = target_user_id
        and target_role.is_super_admin
    ) then
      raise exception using
        errcode = '42501',
        message = 'Only a Super Admin can change a Super Admin assignment.';
    end if;

    if exists (
      select 1
      from public.user_roles as target_assignment
      join public.role_permissions as target_grant
        on target_grant.role_id = target_assignment.role_id
      where target_assignment.user_id = target_user_id
        and not exists (
          select 1
          from public.user_roles as caller_role
          join public.role_permissions as caller_grant
            on caller_grant.role_id = caller_role.role_id
          where caller_role.user_id = caller_id
            and caller_grant.permission_id = target_grant.permission_id
        )
    ) then
      raise exception using
        errcode = '42501',
        message = 'You cannot manage a user with permissions that you do not possess.';
    end if;

    if exists (
      select 1
      from public.roles
      where id = any (normalized_role_ids)
        and is_super_admin
    ) then
      raise exception using
        errcode = '42501',
        message = 'Only a Super Admin can assign the Super Admin role.';
    end if;

    if exists (
      select 1
      from public.role_permissions as desired_grant
      where desired_grant.role_id = any (normalized_role_ids)
        and not exists (
          select 1
          from public.user_roles as caller_role
          join public.role_permissions as caller_grant
            on caller_grant.role_id = caller_role.role_id
          where caller_role.user_id = caller_id
            and caller_grant.permission_id = desired_grant.permission_id
        )
    ) then
      raise exception using
        errcode = '42501',
        message = 'You cannot assign permissions that you do not possess.';
    end if;
  end if;

  if target_user_id = caller_id
    and exists (
      select 1
      from public.role_permissions as desired_grant
      where desired_grant.role_id = any (normalized_role_ids)
        and not exists (
          select 1
          from public.user_roles as caller_current_assignment
          join public.role_permissions as current_grant
            on current_grant.role_id = caller_current_assignment.role_id
          where caller_current_assignment.user_id = caller_id
            and current_grant.permission_id = desired_grant.permission_id
        )
    )
  then
    raise exception using
      errcode = '42501',
      message = 'Users cannot elevate their own permissions.';
  end if;

  select exists (
    select 1
    from public.user_roles as assignment
    join public.role_permissions as grant_row
      on grant_row.role_id = assignment.role_id
    join public.permissions as permission_row
      on permission_row.id = grant_row.permission_id
    where assignment.user_id = target_user_id
      and permission_row.slug in ('roles.edit', 'users.roles_assign')
  )
  into current_has_administration;

  select exists (
    select 1
    from public.role_permissions as grant_row
    join public.permissions as permission_row
      on permission_row.id = grant_row.permission_id
    where grant_row.role_id = any (normalized_role_ids)
      and permission_row.slug in ('roles.edit', 'users.roles_assign')
  )
  into desired_has_administration;

  if target_user_id = caller_id
    and current_has_administration
    and not desired_has_administration
  then
    raise exception 'You cannot remove your own final administrative access.';
  end if;

  if current_has_administration
    and not desired_has_administration
    and not exists (
      select 1
      from public.user_roles as assignment
      join public.role_permissions as grant_row
        on grant_row.role_id = assignment.role_id
      join public.permissions as permission_row
        on permission_row.id = grant_row.permission_id
      where assignment.user_id <> target_user_id
        and permission_row.slug in ('roles.edit', 'users.roles_assign')
    )
  then
    raise exception 'The final administrative user cannot lose access.';
  end if;

  insert into public.user_roles (user_id, role_id, assigned_by)
  select target_user_id, requested_role_id, caller_id
  from unnest(normalized_role_ids) as desired(requested_role_id)
  on conflict (user_id, role_id) do nothing;

  delete from public.user_roles
  where user_id = target_user_id
    and not (role_id = any (normalized_role_ids));

  perform private.record_authorization_audit(
    'users.roles_assign',
    'user',
    target_user_id::text,
    jsonb_build_object('roleIds', to_jsonb(normalized_role_ids))
  );

  return true;
end;
$$;

create or replace function public.create_authorization_permission(
  permission_slug text,
  display_name text,
  permission_description text default null,
  permission_sort_order integer default 100
)
returns bigint
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  normalized_slug text := lower(trim(permission_slug));
  normalized_name text := trim(display_name);
  slug_module text;
  slug_action text;
  created_permission_id bigint;
begin
  perform private.assert_authorized('permissions.create');

  if normalized_slug !~ '^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$' then
    raise exception using
      errcode = '22023',
      message = 'Permission slugs must use the resource.action convention.';
  end if;

  if char_length(normalized_name) < 2 or char_length(normalized_name) > 100 then
    raise exception using
      errcode = '22023',
      message = 'Permission names must contain between 2 and 100 characters.';
  end if;

  slug_module := split_part(normalized_slug, '.', 1);
  slug_action := split_part(normalized_slug, '.', 2);

  insert into public.permissions (
    slug,
    name,
    module,
    action,
    description,
    sort_order,
    is_system,
    is_deprecated
  )
  values (
    normalized_slug,
    normalized_name,
    slug_module,
    slug_action,
    nullif(trim(permission_description), ''),
    greatest(0, coalesce(permission_sort_order, 100)),
    false,
    false
  )
  returning id into created_permission_id;

  perform private.record_authorization_audit(
    'permissions.create',
    'permission',
    created_permission_id::text,
    jsonb_build_object(
      'slug', normalized_slug,
      'name', normalized_name
    )
  );

  return created_permission_id;
end;
$$;

create or replace function public.update_authorization_permission(
  target_permission_id bigint,
  display_name text,
  permission_description text default null,
  permission_sort_order integer default 100
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  target_permission public.permissions%rowtype;
  normalized_name text := trim(display_name);
begin
  perform private.assert_authorized('permissions.edit');

  if char_length(normalized_name) < 2 or char_length(normalized_name) > 100 then
    raise exception using
      errcode = '22023',
      message = 'Permission names must contain between 2 and 100 characters.';
  end if;

  select *
  into target_permission
  from public.permissions
  where id = target_permission_id
    and not is_deprecated
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'Permission not found.';
  end if;

  perform private.assert_permission_delegation_ceiling(target_permission_id);

  if target_permission.is_system then
    raise exception using
      errcode = '42501',
      message = 'System permission metadata is managed by migrations.';
  end if;

  update public.permissions
  set
    name = normalized_name,
    description = nullif(trim(permission_description), ''),
    sort_order = greatest(0, coalesce(permission_sort_order, 100))
  where id = target_permission_id;

  perform private.record_authorization_audit(
    'permissions.edit',
    'permission',
    target_permission_id::text,
    jsonb_build_object(
      'slug', target_permission.slug,
      'name', normalized_name
    )
  );

  return true;
end;
$$;

create or replace function public.delete_authorization_permission(
  target_permission_id bigint
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  target_permission public.permissions%rowtype;
  role_count bigint;
begin
  perform private.assert_authorized('permissions.delete');

  select *
  into target_permission
  from public.permissions
  where id = target_permission_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'Permission not found.';
  end if;

  perform private.assert_permission_delegation_ceiling(target_permission_id);

  if target_permission.is_system then
    raise exception using
      errcode = '42501',
      message = 'System permissions cannot be deleted.';
  end if;

  select count(*)
  into role_count
  from public.role_permissions as grant_row
  join public.roles as role_row on role_row.id = grant_row.role_id
  where grant_row.permission_id = target_permission_id
    and not role_row.is_super_admin;

  if role_count > 0 then
    raise exception using
      errcode = '23503',
      message = 'Remove this permission from every role before deleting it.';
  end if;

  perform private.record_authorization_audit(
    'permissions.delete',
    'permission',
    target_permission_id::text,
    jsonb_build_object(
      'slug', target_permission.slug,
      'name', target_permission.name
    )
  );

  delete from public.permissions where id = target_permission_id;
  return true;
end;
$$;

revoke all on function public.create_authorization_role(text, text, text[]) from public;
revoke all on function public.update_authorization_role(bigint, text, text) from public;
revoke all on function public.update_authorization_role_access(bigint, text, text, text[]) from public;
revoke all on function public.replace_authorization_role_permissions(bigint, text[]) from public;
revoke all on function public.clone_authorization_role(bigint, text) from public;
revoke all on function public.delete_authorization_role(bigint) from public;
revoke all on function public.set_default_authorization_role(bigint) from public;
revoke all on function public.replace_user_authorization_roles(uuid, bigint[]) from public;
revoke all on function public.create_authorization_permission(text, text, text, integer) from public;
revoke all on function public.update_authorization_permission(bigint, text, text, integer) from public;
revoke all on function public.delete_authorization_permission(bigint) from public;

grant execute on function public.create_authorization_role(text, text, text[]) to authenticated;
grant execute on function public.update_authorization_role(bigint, text, text) to authenticated;
grant execute on function public.update_authorization_role_access(bigint, text, text, text[]) to authenticated;
grant execute on function public.replace_authorization_role_permissions(bigint, text[]) to authenticated;
grant execute on function public.clone_authorization_role(bigint, text) to authenticated;
grant execute on function public.delete_authorization_role(bigint) to authenticated;
grant execute on function public.set_default_authorization_role(bigint) to authenticated;
grant execute on function public.replace_user_authorization_roles(uuid, bigint[]) to authenticated;
grant execute on function public.create_authorization_permission(text, text, text, integer) to authenticated;
grant execute on function public.update_authorization_permission(bigint, text, text, integer) to authenticated;
grant execute on function public.delete_authorization_permission(bigint) to authenticated;

alter table public.authorization_audit_log enable row level security;
alter table public.user_roles replica identity full;
alter table public.role_permissions replica identity full;

revoke all on table public.roles from public, anon, authenticated;
revoke all on table public.permissions from public, anon, authenticated;
revoke all on table public.user_roles from public, anon, authenticated;
revoke all on table public.role_permissions from public, anon, authenticated;
revoke all on table public.authorization_audit_log from public, anon, authenticated;
revoke all on sequence public.authorization_audit_log_id_seq
from public, anon, authenticated;

grant select on table public.user_roles to authenticated;
grant select on table public.role_permissions to authenticated;

drop policy if exists "Authenticated users can read roles" on public.roles;
drop policy if exists "Role managers can insert roles" on public.roles;
drop policy if exists "Role managers can update roles" on public.roles;
drop policy if exists "Role managers can delete roles" on public.roles;

drop policy if exists "Authenticated users can read permissions"
on public.permissions;
drop policy if exists "Role managers can insert permissions"
on public.permissions;
drop policy if exists "Role managers can update permissions"
on public.permissions;
drop policy if exists "Role managers can delete permissions"
on public.permissions;

drop policy if exists "Users can read their role assignments"
on public.user_roles;
drop policy if exists "Role managers can assign roles"
on public.user_roles;
drop policy if exists "Role managers can revoke roles"
on public.user_roles;

create policy "Users can observe relevant role assignment changes"
on public.user_roles
for select
to authenticated
using (
  user_id = (select auth.uid())
  or (select public.authorize('users.view'))
  or (select public.authorize('roles.view'))
);

drop policy if exists "Authenticated users can read role permissions"
on public.role_permissions;
drop policy if exists "Role managers can grant permissions"
on public.role_permissions;
drop policy if exists "Role managers can revoke permissions"
on public.role_permissions;

create policy "Authenticated users can observe permission grant changes"
on public.role_permissions
for select
to authenticated
using (true);

drop policy if exists "Admins can insert application settings"
on public.app_settings;
drop policy if exists "Admins can update application settings"
on public.app_settings;

create policy "Theme editors can insert application settings"
on public.app_settings
for insert
to authenticated
with check (
  key = 'theme'
  and (select public.authorize('theme.edit'))
);

create policy "Theme editors can update application settings"
on public.app_settings
for update
to authenticated
using (
  key = 'theme'
  and (select public.authorize('theme.edit'))
)
with check (
  key = 'theme'
  and (select public.authorize('theme.edit'))
);

do $$
begin
  alter publication supabase_realtime add table public.user_roles;
exception
  when duplicate_object then null;
end;
$$;

do $$
begin
  alter publication supabase_realtime add table public.role_permissions;
exception
  when duplicate_object then null;
end;
$$;

notify pgrst, 'reload schema';
