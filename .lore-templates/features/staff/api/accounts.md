# Staff-managed accounts

## Rule

The staff open every account: nobody signs up, and nobody deletes their own. An account signs in by password
alone. There is no code sign-in and no social sign-in, since each of them creates the account it signs into.

Make the first admin with `pnpm user:create-admin <email>`, the command in `src/infra/cli/create-admin.ts`. It
prints a temporary password once, refuses an email that has an account, and makes another admin whenever nobody who
manages the accounts can sign in.

Give each user a list of roles, and keep the map from each role to its permissions in `user.entity.ts`, beside
`ROLES` and `PERMISSIONS`. The template has `admin`, which grants `users:manage`, and `member`, which grants nothing
yet; a project adds its own roles and permissions there. Check a permission, never a role, with
`requirePermission(request, permission)`: in a controller's `preHandler` for all of its routes, or in one handler.
The session's `permissions` tell a client what to offer, and the API checks again on every route.

Manage the accounts at `/api/v1/users`, for whoever holds `users:manage`: `GET` lists them by cursor
(`defaults/api/pagination.md`), `POST` opens one with its name, email and roles, `PATCH /:id` changes its roles or
disables and enables it, and `POST /:id/password` gives it a new temporary password. An account the staff open has its email
confirmed: they vouch for the address, and hand the password over themselves.

Generate a temporary password through the `TemporaryPasswords` port, show it once, in the answer to whoever created
or reset the account, and keep only its hash. Mark the account `mustChangePassword`: until it changes its password
at `POST /api/auth/password`, every protected route answers **403** `password_change_required`, but the change
itself, `GET /api/auth/session` and `sign-out`, marked `config: { temporaryPassword: true }`. A reset ends every
session of the account.

Disable an account in place of deleting it: set `disabledAt` and end every session. The session hook refuses any
session of a disabled account, even one opened since, its sign-in is answered as a wrong password is, and so is a
password reset by email, as a wrong code. Enabling it again ends its sessions too, so none opened while it was off
comes back.

Refuse an admin who would disable their own account or lose `users:manage` themselves, with **422** `own_access`,
before anything changes. Another admin can do either. Lock both accounts, in one order, before deciding, so two
admins changing each other at once go one after the other. Refuse with **403** `not_permitted` whoever gives a role,
changes an account or takes a temporary password for one that holds a permission they lack: a role a project adds
with `users:manage` cannot make itself `admin`.

On every client, send an account whose session says `mustChangePassword` to the form that replaces it, before
anything else: Vite's signed-in route redirects to `/change-password`, Next's and Astro's signed-in area and the
mobile app's signed-in layout show the form in place of what they hold. Give each web app `/users`, linked from the
profile for whoever's session holds `users:manage`: open an account and show its temporary password once, change
roles, disable and enable, and give a new temporary password. Offer none of it on the admin's own row. The client's
contract mirrors the API's roles in `api-contract/users.ts`; a role added on the API is added there and named in
the messages.

## Rationale

Accounts opened by hand are for a product whose people are known: a team, a clinic, an office. A public sign-up
there is a door nobody needs, and so is each code or provider sign-in, which creates the account it signs into.

A command makes the first admin because nothing else can: there is no admin yet to open the account, and no
sign-up. It refuses an email that has an account rather than promoting it, since changing roles is what the routes
are for, by another admin.

Roles add up and permissions are what the code asks for, so a new role is one entry in one map
(`base/api/authorization.md`).

The temporary password is generated, never typed by an admin, so it is not a guessable word, and it is shown once,
so it lives only with the person it was handed to. The API requires its change, not the clients: every client gets
the rule for free, and none can be used to skip it. The change asks for the temporary password again, which the
person has just typed, so it needs no route of its own.

Disabling keeps the history: what the account did stays attributed to it, and enabling it restores it. The stores
ask an app where people open their own accounts to let them delete them; here the staff open them, and disable them.

An admin who could disable themselves or drop their own right to manage could leave nobody who manages the
accounts. Refused for oneself and allowed for another, the right always stays with someone: whoever takes it from
an admin still holds it.

**What this costs:** an account changes only through the staff, and whoever loses their password asks one of them
for a new one, unless the project sends mail and its reset by email.

## Applies to

`User`'s roles, temporary password and `disabledAt`, the use cases that manage accounts, `staff.controller.ts`,
`auth.hook.ts` and `src/infra/cli/`; on each client, its signed-in guard, `features/users/` and
`api-contract/users.ts`.

## Examples

```
✅  requirePermission(request, 'users:manage')
❌  if (user.roles.includes('admin'))

✅  POST /api/v1/users            201 { user, temporaryPassword }
❌  a temporary password stored, mailed or logged

✅  PATCH /api/v1/users/:id       { disabled: true }
❌  DELETE /api/v1/users/:id
```

## Enforcement

**Tests.** `staff.use-case.spec.ts` covers opening an account, the pages of the list, roles, disabling, the refusal
of one's own access and the reset. `staff.controller.spec.ts` covers the 403 `password_change_required` and the
routes that answer anyway, a disabled account's session stopping at the next request and its sign-in refused, and a
member's 403. `check-access.use-case.spec.ts` stops a disabled account, and `sign-in.use-case.spec.ts` refuses it.
On the clients, `temporary-password.spec.tsx` replaces a temporary password before the app opens, and each web
app's `manage-users.spec.tsx` opens an account and shows its password once, disables another, offers nothing on
one's own row, pages, and tells a member they may not.

**Review only.** That a new route asks for the permission it needs, and that a new role is added to the map.
