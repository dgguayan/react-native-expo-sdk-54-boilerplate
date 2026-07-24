# Roles and permissions

Authorization is data-driven. Screens never infer access from editable user
metadata, and protected database operations never trust the client UI.

## Data model

```text
auth.users
    |
    +---< user_roles >--- roles
                              |
                              +---< role_permissions >--- permissions

authorization_audit_log records successful administration changes
```

- `roles` supports unlimited custom roles, one default role, protected system
  roles, and one protected Super Admin role.
- `permissions` is the centralized `resource.action` catalog. Module and action
  columns let the administration UI group new permissions automatically.
- `user_roles` and `role_permissions` are normalized many-to-many tables.
  Composite primary keys prevent duplicate assignments.
- `authorization_audit_log` is append-only to clients and records successful
  role, permission, and assignment mutations.

The seeded roles are Super Admin, Admin, Manager, Staff, and User. Sales,
Cashier, Accountant, tenant-specific, and other roles are created from the
Roles screen without schema or component changes. New users receive the single
role marked as default.

## Runtime model

At session initialization, `AuthProvider` calls
`initialize_my_authorization()` and validates the returned role and permission
arrays before protected UI renders. Its public API includes:

```tsx
const {
  can,
  canAccessPage,
  hasPermission,
  hasAnyPermission,
  hasAllPermissions,
  hasRole,
  refreshAuthorization,
} = useAuth();
```

`hasRole` remains available for the one immutable Super Admin boundary.
Ordinary application decisions use permissions, not role names.

Role assignment and role grant changes are published through Supabase
Realtime. Active clients refresh their authorization snapshot when relevant
rows change, so changes take effect without another login.

## Administration module

The permission-filtered Administration navigation contains:

- **Users**: server-side search, pagination, role filtering, role assignment,
  and an effective-permissions preview.
- **Roles**: counts, creation, editing, cloning, guarded deletion, and default
  role selection.
- **Permissions**: a database-driven catalog with custom permission
  registration and guarded metadata/deletion controls.

The role editor groups permissions by module and provides search, module
expand/collapse, module selection, and bulk enable/clear actions. New catalog
rows appear automatically.

## Client authorization

Protect a page at the route component:

```tsx
export default function SuppliersScreen() {
  return (
    <PermissionScreen permission="suppliers.view">
      <Screen title="Suppliers">{/* content */}</Screen>
    </PermissionScreen>
  );
}
```

Register the same permission on the navigation item:

```ts
{
  name: "suppliers",
  href: "/(protected)/suppliers",
  label: "Suppliers",
  icon: "business-outline",
  requiredPermission: "suppliers.view",
}
```

The shared drawer filters this registry with `canAccessPage`; there are no
role-specific menu branches. Deep links remain protected because the screen
checks the permission independently.

Protect an action with the shared boundary:

```tsx
<RequirePermission permission="suppliers.delete">
  <Button title="Delete supplier" onPress={removeSupplier} />
</RequirePermission>
```

Use `can("suppliers.edit")` when an action should remain visible but disabled.
Client guards improve UX only. The database remains authoritative.

## Backend authorization

For direct table access, use `authorize()` in RLS:

```sql
create policy "Supplier readers can view suppliers"
on public.suppliers
for select
to authenticated
using ((select public.authorize('suppliers.view')));

create policy "Supplier editors can update suppliers"
on public.suppliers
for update
to authenticated
using ((select public.authorize('suppliers.edit')))
with check ((select public.authorize('suppliers.edit')));
```

For privileged or multi-row operations, expose a narrow RPC and check before
touching data:

```sql
create or replace function public.update_supplier(...)
returns ...
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.assert_authorized('suppliers.edit');
  -- Validate input and mutate fully qualified tables.
end;
$$;
```

`private.assert_authorized` raises SQLSTATE `42501`; authenticated PostgREST
requests are rejected as forbidden. Do not grant direct table mutation rights
when a guarded RPC owns the workflow.

## Registering a feature

Add catalog entries in a migration. The UI does not need module-specific code:

```sql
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
  ('suppliers.view', 'View suppliers', 'suppliers', 'view',
   'View supplier records.', 10, true),
  ('suppliers.create', 'Create suppliers', 'suppliers', 'create',
   'Create supplier records.', 20, true),
  ('suppliers.edit', 'Edit suppliers', 'suppliers', 'edit',
   'Update supplier records.', 30, true),
  ('suppliers.delete', 'Delete suppliers', 'suppliers', 'delete',
   'Delete supplier records.', 40, true)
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
```

The insert trigger automatically grants every new permission to Super Admin.
A Super Admin can then assign it to any eligible custom role in the Roles
screen. Delegated administrators can subsequently grant only capabilities
within their own ceiling. Add a typed constant only when application code
references the slug.

## Security invariants

All administration writes go through `SECURITY DEFINER` RPCs with an empty
`search_path`, explicit execute grants, fully qualified relations, and input
validation. Direct client writes to the authorization tables are revoked.

The database enforces these invariants even when the UI is bypassed:

- every authenticated user retains at least one role;
- system roles and permissions cannot be deleted through the app;
- Super Admin always receives every active permission;
- the final Super Admin assignment cannot be removed;
- the final administrative user and administrative permission set are kept;
- a caller cannot grant a role or permission beyond their own effective
  permission ceiling;
- a delegated administrator cannot modify a higher-authority user or role;
- a user cannot use a multi-step role edit/assignment to elevate themselves;
- roles with users and the current default role cannot be deleted;
- permissions assigned to non-Super-Admin roles cannot be deleted;
- global advisory transaction locks serialize access-topology changes so
  concurrent requests cannot bypass final-admin safeguards.

Frontend controls mirror these rules by hiding mutation actions outside the
current user's delegation ceiling and by blocking accidental self-lockout.

## Bootstrap and current-account promotion

Migrations do not execute with an end-user JWT, so they cannot identify a
browser session. The bootstrap is deterministic and contains no email or UUID:

1. The base RBAC migration promotes the sole existing Auth user to Admin.
2. The management migration promotes every existing Admin assignment to Super
   Admin, including the previously bootstrapped current account.
3. If the database contains multiple users but no administrator, a trusted
   deployment job must call the service-role-only
   `bootstrap_admin_by_user_id(target_user_id)` RPC with a configured user UUID.

Keep `SUPABASE_SERVICE_ROLE_KEY` and the configured bootstrap UUID in a trusted
server/deployment environment, never in `EXPO_PUBLIC_*` variables. Remove the
bootstrap configuration after successful promotion.

## Theme authorization

Everyone may read the active theme so it is available during app
initialization. Viewing the settings UI requires `theme.view`; changing the
theme requires `theme.edit`. The same permission is checked by both the UI and
the `app_settings` write RLS policies.

## Deployment and validation

Apply migrations in order:

```bash
supabase db push
```

Validate with Super Admin, delegated Admin, and User accounts:

- navigation and direct page access match effective permissions;
- action controls match their action permissions;
- unauthorized direct REST/RPC calls fail;
- role changes update an active second session;
- self-demotion and final-admin removal fail;
- new users receive the selected default role;
- newly registered permissions appear in the role editor;
- theme writes require `theme.edit`.

The current schema already leaves room for `organization_id`, scoped role
assignments, validity windows, permission inheritance, approval records,
feature flags, and API-principal assignments without changing the core
resource/action contract.
