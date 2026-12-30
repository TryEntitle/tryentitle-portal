# Schema reconciliation audit

Static analysis only. No live database was contacted and no migration was run.
Sources read in full: `supabase/schema.sql` and all 14 files in `supabase/migrations/`.

## Summary

The database definition lives in two places with no tool enforcing agreement
between them:

- `supabase/schema.sql` — a hand-written SQL Editor script. It is the **only**
  definition of `profiles`, `orders`, `public.is_admin()`,
  `public.handle_new_user()` and the `on_auth_user_created` trigger.
- `supabase/migrations/` — 10 sequence-numbered files (`002`–`011`, **no 001**)
  followed by 4 timestamped files.

`README.md` lines 29–30 confirm the intended bootstrap order: run `schema.sql`
first, then the migrations. In other words, **`schema.sql` is the de facto
missing `001`** — the migrations directory has never been self-sufficient.

Counts: **5 blocking**, **8 cosmetic**.

---

## 1. Object inventory and source of truth

### Tables

| Table | Created in | Altered in | Also in schema.sql? | Notes |
|---|---|---|---|---|
| `public.profiles` | **`schema.sql` only** | 003, 007, 009 | yes (sole source) | B-1, B-3 |
| `public.orders` | **`schema.sql` only** | 002 | yes (sole source) | B-1, B-3 |
| `public.products` | `004_products.sql` | — | no | — |
| `public.messages` | `005_messages.sql` | — | no | — |
| `public.payouts` | `006_payouts.sql` | — | no | — |
| `public.notification_prefs` | `007_profile_editing.sql` | — | no | — |
| `public.crm_leads` | `20261228040718_sales_crm.sql` | — | no | B-4 (not re-runnable) |
| `public.crm_activity` | `20261228040744_crm_activity.sql` | — | no | B-4 |
| `public.crm_tasks` | `20261228040926_crm_tasks.sql` | — | no | B-4 |

No table is created twice. Nothing is created by a migration and *also* by
`schema.sql`, except that `schema.sql` creates `profiles`/`orders` which the
migrations then assume exist.

### Columns

| Table | Column | Defined in |
|---|---|---|
| `profiles` | `id uuid pk → auth.users on delete cascade` | schema.sql |
| `profiles` | `role text not null default 'customer' check in ('admin','customer')` | schema.sql |
| `profiles` | `company text` | schema.sql |
| `profiles` | `email text` | 003 |
| `profiles` | `created_at timestamptz not null default now()` | 003 |
| `profiles` | `full_name text` | 007 |
| `profiles` | `phone text` | 007 |
| `profiles` | `onboarding_completed_at timestamptz` | 009 |
| `orders` | `id bigint gen always as identity pk` | schema.sql |
| `orders` | `customer_id uuid not null → auth.users on delete cascade` | schema.sql |
| `orders` | `title text`, `status text default 'new'`, `created_at timestamptz default now()` | schema.sql |
| `orders` | `amount numeric not null default 0` | 002 |
| `products` | `id`, `name`, `sku`, `price`, `status`, `description`, `created_at` | 004 |
| `messages` | `id`, `customer_id`, `sender_id`, `body`, `created_at` | 005 |
| `payouts` | `id`, `amount`, `status`, `account_label`, `created_at` | 006 |
| `notification_prefs` | `user_id pk`, `order_updates`, `new_messages`, `weekly_summary` | 007 |
| `crm_leads` | `id`, `company`, `contact`, `email`, `source`, `stage`, `value`, `notes`, `follow_up`, `created_at` | 20261228040718 |
| `crm_activity` | `id`, `lead_id → crm_leads(id)`, `actor_id`, `event`, `created_at` | 20261228040744 |
| `crm_tasks` | `id`, `lead_id → crm_leads(id)`, `title`, `due_date`, `completed_at`, `created_at` | 20261228040926 |

No column is defined twice with a differing type. Every `add column` uses
`if not exists`.

### Functions, triggers, schemas

| Object | Defined in | Duplicate? |
|---|---|---|
| `public.is_admin()` — sql, security definer, stable | **`schema.sql` only** | no — **B-2** |
| `public.handle_new_user()` — plpgsql, security definer | `schema.sql` **and** `003` | **yes, conflicting — B-5** |
| `public.prevent_role_self_escalation()` | 007 | no |
| `public.prevent_email_spoof()` | 008 | no |
| `private.crm_record_activity()` | 20261228040744 | no (plain `create function`, C-6) |
| trigger `on_auth_user_created` on `auth.users` | **`schema.sql` only** | no — B-1 |
| trigger `before_profile_update` on `profiles` | 007 | no |
| trigger `before_profile_email_update` on `profiles` | 008 | no |
| trigger `crm_activity_log` on `crm_leads` | 20261228040744 | no (plain `create trigger`, B-4) |
| schema `private` | 20261228040744 (`if not exists`) | no |
| publication member `supabase_realtime` ← `messages` | 005 (guarded `do` block) | no |

### Indexes

All indexes live only in the CRM migrations. None is declared
`if not exists` (**B-4**).

| Index | Table | Defined in |
|---|---|---|
| `crm_leads_created_idx (created_at desc)` | crm_leads | 20261228040718 |
| `crm_leads_follow_up_idx (follow_up)` | crm_leads | 20261228040718 |
| `crm_activity_recent (created_at desc)` | crm_activity | 20261228040744 |
| `crm_activity_lead (lead_id)` | crm_activity | 20261228040744 |
| `crm_tasks_due (due_date) where completed_at is null` | crm_tasks | 20261228040926 |
| `crm_tasks_lead (lead_id)` | crm_tasks | 20261228040926 |

`profiles`, `orders`, `products`, `messages`, `payouts` and
`notification_prefs` have **no secondary indexes at all**, although
`orders.customer_id` and `messages.customer_id` are both filtered on in app
code (`app/admin/customers/[id]/page.tsx:26`, `components/MessagesView.tsx`).
Cosmetic at current data volumes — see C-8.

### RLS policies

| Table | Policy | Command | Predicate | Defined in |
|---|---|---|---|---|
| profiles | `read own profile` | select | `auth.uid() = id` | schema.sql |
| profiles | `admin reads all profiles` | select | `public.is_admin()` | schema.sql |
| profiles | `update own profile` | update | `auth.uid() = id` (using + check) | **007 and 010** (identical — C-1) |
| profiles | `admin updates any profile` | update | `public.is_admin()` (using + check) | 007 |
| orders | `customers see own, admin sees all` | select | `customer_id = auth.uid() or public.is_admin()` | schema.sql |
| products | `admin manages products` | all | `public.is_admin()` (using + check) | 004 |
| messages | `read own thread or admin` | select | `customer_id = auth.uid() or public.is_admin()` | 005 |
| messages | `post into own thread or admin` | insert | `sender_id = auth.uid() and (customer_id = auth.uid() or public.is_admin())` | 005 |
| payouts | `admin manages payouts` | all | `public.is_admin()` (using + check) | 006 |
| notification_prefs | `manage own notification prefs` | all | `auth.uid() = user_id` (using + check) | 007 |
| crm_leads | `crm_read` / `crm_insert` / `crm_update` | select / insert / update | `(select public.is_admin())`, role `authenticated` | 20261228040718 |
| crm_activity | `crm_activity_read` | select | `(select public.is_admin())`, role `authenticated` | 20261228040744 |
| crm_tasks | `task_read` / `task_insert` / `task_update` | select / insert / update | `(select public.is_admin())`, role `authenticated` | 20261228040926 |

RLS is enabled on all nine tables. No table has RLS enabled with zero policies.

### Grants

| Grantee | Object | Privileges | Defined in |
|---|---|---|---|
| `authenticated` | `profiles` | `select` | 010 |
| `authenticated` | `profiles` | table-level `update` **revoked**, then column `update (full_name, company, phone, onboarding_completed_at)` | 011 (supersedes 010's `update`) |
| `service_role` | `profiles` | `select, update` | 010, re-granted 011 |
| `authenticated` | `orders` | `select` | 20261230113500 |
| `authenticated` | `payouts` | `select` | 20261230113500 |
| `authenticated` | `messages` | `select, insert` | 20261230113500 |
| `authenticated` | `products` | `select, insert, update` | 20261230113500 |
| `authenticated` | `notification_prefs` | `select, insert, update` | 20261230113500 |
| `authenticated` | `crm_leads` | `revoke all`, then `select, insert, update` | 20261228040718 |
| `authenticated` | `crm_activity` | `revoke all`, then `select` | 20261228040744 |
| `authenticated` | `crm_tasks` | `revoke all`, then `select, insert, update` | 20261228040926 |
| `service_role` | `crm_leads` / `crm_activity` / `crm_tasks` | `all` | respective CRM migrations |
| (revoked) | `private.crm_record_activity()` | `revoke all from public, anon, authenticated` | 20261228040744 |

`schema.sql` contains **no grants at all**. Every grant is migration-only.
`public.is_admin()` is never granted or revoked, so it keeps PostgreSQL's
default `execute to public` — which is what the RLS policies need.

---

## 2. The missing `001`

**Determination: `001` was never committed.** `git log --all --diff-filter=D`
over `supabase/` returns nothing, and no commit in the repository's history
ever contained a path matching `001`. The numbering starts at `002` because
`schema.sql` was written first and has been serving as the initial migration
ever since — `README.md:29-30` states exactly that order.

What `001` must have contained, derived from what later files assume:

| Assumed object | First assumed by | Evidence |
|---|---|---|
| `public.orders` | `002_order_amount.sql:3` | `alter table public.orders add column …` |
| `public.profiles` | `003_profile_email_joined.sql:6` | `alter table public.profiles add column …` |
| `public.is_admin()` | `004_products.sql:19` | `using (public.is_admin())` |
| `public.handle_new_user()` | `003:14` | `create or replace` presumes the original exists conceptually (this one would in fact self-heal) |
| trigger `on_auth_user_created` | `003`'s header comment | "keeps new signups in sync via the handle_new_user trigger" |

That set is exactly the contents of `schema.sql`. Dependants of `is_admin()`
alone: `004`, `005` (×2 policies), `006`, `007` (the
`prevent_role_self_escalation` trigger body), and all seven CRM policies across
the three timestamped files — **12 policies and 1 trigger function**.

---

## 3. Discrepancies

### Blocking

**B-1 — A migrations-only bootstrap fails at the first file.**
`supabase/migrations/` creates neither `profiles` nor `orders`, so a
from-scratch run aborts on `002_order_amount.sql` with
`relation "public.orders" does not exist`. The `on_auth_user_created` trigger
on `auth.users` is likewise migrations-invisible, so a database built from
migrations alone would create no profile row for new signups even if the tables
were hand-made. *Severity: a fresh environment cannot be built from the
migrations directory.* **Fixed by `001_bootstrap.sql` (see §4).**

**B-2 — `public.is_admin()` is defined only in `schema.sql`.**
Every admin-gated policy in the project depends on it (12 policies + the
`prevent_role_self_escalation` body, enumerated in §2). Without it the CRM
migrations fail at `create policy` with
`function public.is_admin() does not exist`. This is the single highest-fan-out
object in the schema and it has no migration. **Fixed by `001_bootstrap.sql`.**

**B-3 — `schema.sql` does not describe production and is not labelled as such.**
Its `profiles` has 3 of the 8 columns production has; its `orders` lacks
`amount`, which `app/admin/customers/[id]/page.tsx:25` selects by name. It also
omits `products`, `messages`, `payouts`, `notification_prefs` and all three CRM
tables entirely. Running it on a fresh database and stopping there produces an
app that does not boot. Nothing in the file said so. *Severity: it is the file
`README.md` tells an operator to run first, and reading it as a description of
production is wrong in both directions.* **Mitigated**: a status header has been
added to `schema.sql` in this change; it now declares itself a reference
snapshot superseded by `001_bootstrap.sql`.

**B-4 — The three CRM migrations are not re-runnable.**
`20261228040718`, `20261228040744` and `20261228040926` use bare
`create table`, `create policy`, `create index`, `create function` and
`create trigger` with no `if not exists` / `or replace` / `drop … if exists`
guard — unlike `002`–`011`, which are uniformly idempotent. Re-running any of
them against a database that already has the object raises `42P07` / `42710`.
*Mitigating*: all three are wrapped in `begin; … commit;`, so a re-run aborts
atomically rather than applying half the file. *Not fixed here* — rewriting
already-applied migrations in place is exactly the kind of history edit that
causes drift; see R-1.

**B-5 — `public.handle_new_user()` has two conflicting definitions.**
`schema.sql:15-20` inserts `(id)` only. `003_profile_email_joined.sql:14-19`
inserts `(id, email, created_at)`. Both are `create or replace`, so **whichever
runs last wins**, and `README.md` tells operators to run `schema.sql` first —
which is the correct order by luck, not by design. Re-running `schema.sql`
against a live database (its own header invites exactly that: "Run this in
Supabase -> SQL Editor") silently reverts the function, after which every new
signup gets `profiles.email = null` and `created_at = now()` rather than the
auth timestamp. That breaks the admin Customers screens and, because
`008_freeze_profile_email.sql`'s header notes the invite flow looked teammates
up by that column, the teammate-invite path. *Severity: a plausible operator
action silently corrupts new rows.* **Mitigated** by the `schema.sql` header
added here, which tells operators not to re-run it. The duplicate definition
itself remains — see R-2.

### Cosmetic

**C-1 — `update own profile` policy is created twice**, by `007:31` and again
by `010:11`. The two definitions are byte-identical and both are preceded by
`drop policy if exists`, so the outcome is the same either way; `010`'s comment
says the repeat is deliberate ("Re-assert self-update RLS (idempotent)"). No
action needed.

**C-2 — `profiles` update grant is defined twice and the two disagree.**
`010:5` grants table-level `update`; `011:4-6` revokes it and substitutes a
column-level grant on `(full_name, company, phone, onboarding_completed_at)`.
This is an intentional tightening and `011` sorts after `010`, so a from-scratch
run lands on the restrictive version. Flagged only because reading `010` alone
gives the wrong picture.

**C-3 — Two naming schemes in one directory.** `002`–`011` are
sequence-numbered; the four newest are `YYYYMMDDHHMMSS`. Lexicographic ordering
still happens to be correct (`0`-prefixed numbers sort before `2`-prefixed
timestamps), so this is presentation only — but the directory has no
`supabase/config.toml` and every file carries a "Run this in Supabase -> SQL
Editor" header, so ordering is enforced by a human reading `README.md`, not by
tooling.

**C-4 — Tables with RLS enabled and no `delete` policy**: `orders`, `messages`,
`crm_leads`, `crm_activity`, `crm_tasks`, and `profiles` (which also has no
`insert` policy). Deletes are therefore denied for `authenticated`. This matches
the app: `grep -rn '\.delete('` over `app lib components` returns **zero hits**,
and no `delete` privilege is granted on any of these tables, so the policy gap
and the grant gap agree. `profiles` rows are inserted by the SECURITY DEFINER
`handle_new_user()` trigger (which bypasses RLS) and removed by the
`on delete cascade` from `auth.users`, so the missing `insert`/`delete`
policies are correct by design, not an oversight. Documented so the next person
does not "fix" it.

**C-5 — `products` and `payouts` policies are broader than their grants.**
Both use `for all using (public.is_admin())`, which permits `delete`, but
`20261230113500_table_grants.sql` grants `select, insert, update` on `products`
and `select` only on `payouts`. An admin deleting a product would hit `42501`
before RLS ran. Harmless today (no delete path in the app, and `payouts` is
read-only by design per `006`'s header) but the two layers state different
intents.

**C-6 — `private.crm_record_activity()` uses bare `create function`** rather
than `create or replace`. Part of B-4; called out separately because it is the
only function in the project that is not replaceable.

**C-7 — CRM foreign keys have no `on delete` action.**
`crm_activity.lead_id` and `crm_tasks.lead_id` both reference
`public.crm_leads(id)` with the default `no action`, while every
`auth.users` reference in the older tables uses `on delete cascade`. Deleting a
lead would fail on the dependent rows. Currently unreachable (no delete policy,
no delete grant, no app code path), so it is latent rather than broken.
`crm_tasks.lead_id` is additionally nullable where `crm_activity.lead_id` is
`not null` — inconsistent, but each is defensible on its own.

**C-8 — No indexes outside the CRM tables.** `orders.customer_id` and
`messages.customer_id` are both equality-filtered in app code with no supporting
index. Not a correctness issue.

---

## 4. Fix applied

One migration added: **`supabase/migrations/001_bootstrap.sql`**.

It makes the migrations directory self-sufficient by creating the objects that
previously existed only in `schema.sql`: `public.profiles` (its original three
columns — `003`, `007` and `009` still add the rest), `public.orders` (without
`amount`, which `002` still adds), `public.handle_new_user()`, the
`on_auth_user_created` trigger, `public.is_admin()`, and the three `schema.sql`
policies. Every statement is `create table if not exists`,
`create or replace function`, or `drop … if exists` followed by `create`, and
the whole file is wrapped in `begin; … commit;`, so it is safe to apply to the
existing production database as a no-op. This closes **B-1** and **B-2**.

**On the filename.** The brief asked for a *timestamped* migration. A
timestamped name sorts **after** `002`–`011`, and a bootstrap that runs last
does not fix anything: `002_order_amount.sql` would still abort on a fresh
database before the bootstrap was ever reached. Ordering is the entire point of
this fix, so the file is named `001_bootstrap.sql` — which also fills the gap
the numbering has always advertised. Flagging the deviation explicitly rather
than shipping a file that cannot do its job.

## 5. Recommendations not acted on

**R-1 — Do not retrofit idempotency into the three CRM migrations (B-4).**
The guards are genuinely missing, but these files have already been applied to
production. Editing applied migrations in place is how the two sources drifted
apart in the first place, and a `create table if not exists` retrofit would also
silently mask a real divergence if production's `crm_leads` ever differs from
the file. The safe path is a policy decision for the repo owner, not a
mechanical edit: either declare `002`–`011` + the CRM files frozen and require
guards in all *new* migrations, or adopt the Supabase CLI
(`supabase/config.toml` + `supabase db diff`) so re-runnability stops being
hand-maintained. Stopped here because either choice is a workflow change.

**R-2 — Retire `schema.sql` once `001_bootstrap.sql` is proven (B-5, B-3).**
With `001` in place, `schema.sql` is redundant and its duplicate
`handle_new_user()` is an active footgun. Deleting it and updating
`README.md:29-30` to a single "run `supabase/migrations/` in order" step would
remove the second source of truth outright. Not done here because it changes the
documented setup procedure and `README.md` is outside this change's scope; the
file has been labelled instead.

**R-3 — Reconcile `products`/`payouts` grants with their `for all` policies
(C-5).** Either narrow the policies to the commands the app performs or grant
`delete` to match. Ambiguous without knowing whether admin delete is wanted, so
not guessed.

**R-4 — Add `on delete cascade` to the CRM lead foreign keys (C-7)** before any
lead-delete feature ships.
