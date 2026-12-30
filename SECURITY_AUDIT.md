# Repository Security & Hygiene Audit

**Repository:** `TryEntitle/tryentitle-portal` (public)
**Audit date:** 2026-12-30
**Scope:** full git history across all refs (including unreachable commits), working tree, `.gitignore` coverage, branch inventory
**Baseline:** `origin/main` @ `0bb0fb0`

> No secret values appear in this document. Credential-shaped findings are described by
> location, variable name and shape only.

---

## 1. Scan coverage

| Scan | Command | Scope | Result |
|---|---|---|---|
| Full history | `gitleaks detect --source . --log-opts="--all" --redact` | 157 commits, ~977 KB | **no leaks found** |
| History + unreachable | `gitleaks detect --source . --log-opts="--all --reflog" --redact` | 169 commits, ~1.30 MB | **no leaks found** |
| Working tree | `gitleaks detect --no-git --source . --redact` | ~410 KB | **no leaks found** |
| Object-database sweep | `git cat-file --batch-all-objects` + pattern grep | **all 387 blobs** | 1 finding (see 2.1) |

`gitleaks` version 8.30.1.

**Why the object-database sweep was added.** `gitleaks` scans commit *diffs*; reachable-commit
counts (212 via `git log --all`, 179 non-merge) exceed the 157/169 it reported, because merge
commits and duplicate-root commits produce no diff to scan. Grepping every blob in the object
store closes that gap and is the authoritative pass. It found one item `gitleaks` did not —
`gitleaks` ships no Sentry-DSN rule by default.

The repository contains **12 unreachable commits** (222 with `--reflog` vs 211 reachable),
consistent with the aborted history rewrite described in section 3. These were scanned and are
clean.

---

## 2. Findings

### 2.1 Hardcoded Sentry DSN committed on a public branch — MEDIUM

| Field | Value |
|---|---|
| Commit | `c609839c3f606126432348dc0e6dba7f596de04b` ("changes sentry", 2026-10-27) |
| Files | `instrumentation-client.ts`, `sentry.edge.config.ts`, `sentry.server.config.ts` |
| Rule | manual pattern (`https://<32-hex>@o<org-id>.ingest.us.sentry.io/<project-id>`) — not covered by any default `gitleaks` rule |
| Match | `dsn: "https://REDACTED@REDACTED.ingest.us.sentry.io/REDACTED"` |
| Reachable from | `feature_Sentry_new` and **`origin/feature_Sentry_new`** (pushed; public) |
| In `origin/main`? | **No** |

A Sentry client DSN is an ingest-write credential. It is shipped to browsers by design, so it is
not a confidentiality breach, but a DSN exposed on a public repo lets anyone forge events into the
project and burn its event quota. It is **not** a data-read credential: it cannot retrieve existing
events or project data.

Current `main` is clean — all three live configs read the DSN from the environment:

```
sentry.client.config.ts:4:  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
sentry.server.config.ts:4:  dsn: process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN,
sentry.edge.config.ts:4:    dsn: process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN,
```

The exposure survives only on the stale `feature_Sentry_new` branch.

### 2.2 Supabase keys — NOT found in history

Targeted checks, all across `--all --reflog`:

| Pattern | Method | Result |
|---|---|---|
| Supabase JWT prefix (base64 `{"alg":"HS256",` header, literal elided) | `git log -S`, all-blob grep | **no match anywhere** |
| `SUPABASE_SERVICE_ROLE_KEY` | `git log -S` | 2 commits — **variable name only**, no value |
| `service_role` | `git log -S` | 14 commits — all SQL `GRANT`/RLS statements and prose |
| `sk-` / `sk-ant-` / `sk-proj-` | `git log -S` | **no match** |
| Slack webhook `hooks.slack.com/services/T…` | all-ref grep | **no match** |
| AWS `AKIA…`, `gh[pousr]_…`, `xox[baprs]-…`, PEM private keys | all-ref grep | **no match** |
| Real Supabase project URL `https://<ref>.supabase.co` | all-ref grep | **no match** |

The three blobs matching `SUPABASE_SERVICE_ROLE_KEY=` are all `.env.example` revisions. Every
value in them is a placeholder (`YOUR-A…`, `YOUR-S…`, `your-o…`), verified field by field:

```
NEXT_PUBLIC_SUPABASE_URL        PLACEHOLDER    SENTRY_DSN           PLACEHOLDER
NEXT_PUBLIC_SUPABASE_ANON_KEY   PLACEHOLDER    SENTRY_ORG           PLACEHOLDER
SUPABASE_SERVICE_ROLE_KEY       PLACEHOLDER    SENTRY_PROJECT       PLACEHOLDER
SLACK_WEBHOOK_URL               empty          SENTRY_AUTH_TOKEN    PLACEHOLDER
```

### 2.3 `.env.local` was NEVER committed — confirmed

Verified two independent ways, not merely "is it ignored now":

1. `git log --all --reflog --diff-filter=A --name-only -- '*.env*' '.env*' '**/.env*'` — the only
   `.env`-family file ever **added** is `.env.example`, in the initial scaffold commits
   (`c2cb3f4`, `4452f2b`, 2026-10-14).
2. Enumerating every tree of every reachable and unreachable commit
   (`git ls-tree -r` over `git rev-list --all --reflog`) and filtering for `.env` paths returns
   exactly one path: **`.env.example`**.

No `.env`, `.env.local`, or any other variant has ever existed in any tree on any ref.

---

## 3. `.git-rewrite` status

| Field | Value |
|---|---|
| Location | `/Users/geepeemac/Desktop/TryEntitle-Enterprise/tryentitle-portal/.git-rewrite` (main working tree) |
| Tracked by git? | **No** — absent from the index and from every tree on every ref |
| Contents | empty: `map/` and `t/`, both 0 entries; **0 B** total |
| Created | 2026-10-22 21:51 |

This is leftover scaffolding from a `git filter-branch` run (`map/` holds the old→new SHA mapping,
`t/` is the rewrite workspace). Both are empty, so the rewrite either aborted early or completed
and was not cleaned up. Its date lines up with the 12 unreachable commits still in the object store.

It is purely local, untracked cruft. It carries no secret and poses no disclosure risk, but it
causes `git filter-branch` to refuse to run again ("Cannot create a new backup"), so it should be
removed.

**Recommendation:** `rm -rf .git-rewrite` in the main working tree.
**Not performed here** — it lies outside this worktree; the parent session owns that cleanup.
The hardened `.gitignore` now also ignores the path, so a future rewrite's leftovers cannot be
committed by accident.

---

## 4. `.gitignore` changes

Previous contents covered only `node_modules`, `.next`, `.env.local`, `next-env.d.ts`,
`tsconfig.tsbuildinfo` — notably `.env.local` alone, leaving `.env`, `.env.production` and every
other variant committable.

Now grouped and expanded to cover all `.env*` variants (with `!.env.example` negated), editor/OS
cruft, build and coverage output, `*.log`, `.vercel`, `.turbo`, and `.git-rewrite`.

**Tracked-file conflict check (run before editing).** `git ls-files` matched exactly one proposed
pattern: `.env.example`, which the `!.env.example` negation preserves. Verified after the change:

- `git check-ignore -v .env.example` → exit 1 (not ignored) ✅
- `git ls-files -i -c --exclude-standard` → empty; **no tracked file became ignored** ✅
- Smoke-tested ignored: `.env`, `.env.local`, `.env.production`, `.env.test.local`, `.DS_Store`,
  `debug.log`, `.vercel/`, `.turbo/`, `coverage/`, `.git-rewrite/`, `dist/`, `.idea/`, `.vscode/` ✅

No tracking was broken.

---

## 5. Branch deletion candidates

**Nothing has been deleted.** This is a recommendation list only; branch deletion needs the
owner's explicit sign-off.

### 5a. Remote branches fully merged into `origin/main` — safe to delete

All are `ahead=0`, so deleting them loses no commits.

| Branch | Last commit | Behind main |
|---|---|---|
| `origin/cursor/analytics-dashboard-v4-3370` | 2026-11-10 | 118 |
| `origin/cursor/auth-signup-reset-onboarding-3370` | 2026-11-10 | 113 |
| `origin/cursor/billing-payouts-money-actions-3370` | 2026-11-11 | 120 |
| `origin/cursor/fix-idempotent-rls-policies-0aff` | 2026-11-11 | 122 |
| `origin/cursor/login-mobile-polish-3370` | 2026-11-11 | 111 |
| `origin/cursor/post-login-business-popup-3370` | 2026-11-11 | 109 |
| `origin/cursor/slack-pr-alerts-0aff` | 2026-11-11 | 124 |
| `origin/cursor/supabase-missing-env-redirect-16df` | 2026-11-11 | 105 |
| `origin/feat/frontend-prototype-agents` | 2026-12-28 | 37 |
| `origin/feat/frontend-prototype-canvas` | 2026-12-28 | 7 |
| `origin/feat/frontend-prototype-dashboard` | 2026-12-28 | 34 |
| `origin/feat/frontend-prototype-emails` | 2026-12-28 | 13 |
| `origin/feat/frontend-prototype-inbox` | 2026-12-28 | 31 |
| `origin/feat/frontend-prototype-meetings` | 2026-12-28 | 22 |
| `origin/feat/frontend-prototype-messages` | 2026-12-28 | 28 |
| `origin/feat/frontend-prototype-notes` | 2026-12-28 | 19 |
| `origin/feat/frontend-prototype-tasks` | 2026-12-28 | 25 |
| `origin/feat/frontend-prototype-whiteboards` | 2026-12-28 | 10 |
| `origin/feat/compact-workspace` | 2026-12-27 | 56 |
| `origin/feat/customers-workspace` | 2026-12-27 | 52 |
| `origin/feat/dashboard-overview` | 2026-12-27 | 63 |
| `origin/feat/leads-workspace` | 2026-12-27 | 52 |
| `origin/feat/sales-crm` | 2026-12-27 | 80 |
| `origin/release/crm-infrastructure` | 2026-12-27 | 80 |
| `origin/fix/admin-analytics-recovery` | 2026-12-27 | 75 |
| `origin/fix/portal-responsiveness` | 2026-12-27 | 66 |
| `origin/fix/supabase-migration-history` | 2026-12-27 | 77 |
| `origin/fix/nav-icon-client-boundary` | 2026-10-15 | 152 |
| `origin/feature/dashboard-states` | 2026-10-22 | 134 |
| `origin/feature_board-canvas-template-prop` | 2026-12-30 | 3 |
| `origin/feature_code-cleanup-comments` | 2026-10-16 | 145 |
| `origin/feature_dashboard-figma-charts` | 2026-10-15 | 150 |
| `origin/feature_demo-login-redirect-and-404-page` | 2026-10-27 | 131 |
| `origin/feature_remove-demo-basepath` | 2026-10-16 | 144 |
| `origin/feature_sentry-error-monitoring` | 2026-10-27 | 131 |
| `origin/feature_v1.5dahboardupdates` | 2026-10-15 | 153 |

**36 merged remote branches.** The superseded `cursor/*` (8) and `feat/frontend-prototype-*` (10)
sets the brief called out are all here.

### 5b. Remote branches with unmerged commits — review before deleting

Deleting these **does** lose commits. `feature_Sentry_new` is the priority: it is the sole carrier
of finding 2.1.

| Branch | Last commit | Ahead | Behind | Note |
|---|---|---|---|---|
| `origin/feature_Sentry_new` | 2026-10-27 | 1 | 128 | **Carries the hardcoded DSN (2.1).** Superseded by `feature_sentry-error-monitoring` (merged). Delete after rotating. |
| `origin/feature_add-sentry-nextjs` | 2026-10-27 | 1 | 132 | Superseded by merged Sentry work |
| `origin/cursor/fix-email-spoof-invite-0aff` | 2026-11-11 | 2 | 128 | Fix appears landed via `8cdab11` (#8) |
| `origin/cursor/fix-login-prerender-supabase-env-0aff` | 2026-11-11 | 1 | 127 | Superseded; `fd8d13a` landed |
| `origin/cursor/restore-split-login-3370` | 2026-11-11 | 1 | 107 | Superseded by `52d76ed` (#18) |
| `origin/cursor/security-hardening-headers-images-0aff` | 2026-11-11 | 2 | 128 | **Check before deleting** — security hardening may be unlanded |
| `origin/cursor/simple-login-and-safe-biz-popup-3370` | 2026-11-11 | 2 | 108 | Superseded by `3de1675` |
| `origin/cursor/supabase-config-outage-page-bd04` | 2026-11-18 | 1 | 104 | `24b094c` — verify landed |
| `origin/fix/crm-security-performance` | 2026-12-27 | 1 | 93 | **Check before deleting** — security/perf work |
| `origin/feat/inbox-read-state` | 2026-12-27 | 6 | 62 | Active-looking |
| `origin/feat/operations-inbox` | 2026-12-27 | 7 | 62 | Active-looking |
| `origin/feat/frontend-prototype-leads` | 2026-12-28 | 4 | 4 | Active |
| `origin/feat/frontend-prototype-lead-detail` | 2026-12-28 | 6 | 4 | Active (stage 13 landed as #47) |
| `origin/feat/frontend-prototype-templates` | 2026-12-28 | 1 | 4 | Active |
| `origin/fix_messages_table_grants` | 2026-12-30 | 1 | 1 | Active |
| `origin/fix_prototype-auth-gate` | 2026-12-30 | 1 | 0 | Active |

### 5c. Local branches merged into `origin/main` — safe to delete locally

`feature_adddashboardv2`, `feature_board-canvas-template-prop`, `feature_code-cleanup-comments`,
`feature_dashboard-figma-charts`, `feature_demo-login-redirect-and-404-page`,
`feature_nav-icon-client-boundary`, `feature_remove-demo-basepath`,
`feature_sentry-error-monitoring`, `feature_add-sentry-nextjs`, `feature_sentry-wizard-setup`,
`feature_v1.5dahboardupdates`, `feature/dashboard-states`, `feature_new-design-admin`,
`chore_reconcile-schema-migrations`, `t3/inbox-pr-conflict-review`, `t3/repo-security-hygiene`.

Local branches still **ahead** of `origin/main`, keep for now: `chore_eslint-and-ci-checks`,
`fix_prototype-auth-gate`, `fix_messages_table_grants`, `t3/eslint-ci-checks`,
`t3/prototype-auth-gate`, `t3/reconcile-schema-migrations`, `scratch/pr31-conflict-probe`,
`feature_sentry-instrumentation-client-rename`, `fix_supabase-security-advisor-warnings`,
`feature_Sentry_new`.

> **Local `main` is stale** — it sits at `fadd5d6` (2026-10-27), 134+ commits behind
> `origin/main` (`0bb0fb0`). Fast-forward it before branching off it again.

---

## 6. Is key rotation still required?

### Supabase anon and `service_role` keys — **YES, still rotate**

This audit found **no Supabase key in git history** — no JWT prefix in any of 387 blobs on any
ref, reachable or not, and no `.env`-family file beyond `.env.example` ever committed. The
repository is not, and apparently never was, the exposure vector.

That does not retire the rotation. The keys were exposed **in a chat transcript** (2026-10-24),
which is an exposure path this scan cannot see and git history cannot clear. A `service_role` key
bypasses row-level security entirely, so anyone holding it has unrestricted read/write on the
project database. **Rotation remains required and should be treated as the top priority.**

The useful new information is narrower scope: because the keys were never committed, rotation is
all that is needed — **no history rewrite is required for them.** Prior rewrite attempts (section 3)
were unnecessary for this purpose.

### Sentry DSN — **YES, rotate (lower priority)**

The DSN in finding 2.1 is live on a public branch. Rotate the Sentry key/project DSN, or accept the
risk knowingly: a DSN is browser-shipped by design, so the realistic impact is forged events and
quota abuse, not data disclosure.

---

## 7. Prioritised remediation

| # | Priority | Action | Owner | Status |
|---|---|---|---|---|
| 1 | **Critical** | Rotate the Supabase `service_role` key (chat-transcript exposure; bypasses RLS). Update Vercel env vars + any CI secrets. | Owner | Pending |
| 2 | **High** | Rotate the Supabase anon key alongside it; redeploy so `NEXT_PUBLIC_SUPABASE_ANON_KEY` is refreshed everywhere. | Owner | Pending |
| 3 | **Medium** | Rotate the Sentry DSN (2.1), then delete `origin/feature_Sentry_new` to remove the only ref carrying it. | Owner | Pending |
| 4 | **Medium** | Audit the Supabase project for anomalous access between 2026-10-24 and the rotation date. | Owner | Pending |
| 5 | **Low** | `rm -rf .git-rewrite` in the main working tree (empty, untracked, blocks future `filter-branch`). | Parent session | Pending |
| 6 | **Low** | Fast-forward local `main` from `fadd5d6` to `origin/main`. | Owner | Pending |
| 7 | **Low** | Delete the 36 merged remote branches in 5a after sign-off. | Owner | Pending |
| 8 | **Low** | Triage 5b, confirming `cursor/security-hardening-headers-images-0aff` and `fix/crm-security-performance` landed before deleting. | Owner | Pending |
| 9 | **Low** | Add `gitleaks` to CI (pre-commit hook or GitHub Action) to catch future leaks at push time. | Owner | Pending |
| 10 | **Low** | Add a custom `gitleaks` rule for Sentry DSNs — the default ruleset has none and missed 2.1. | Owner | Pending |

### No history rewrite is required

The only real credential in history is a browser-shipped Sentry DSN on one unmerged branch,
removable by deleting that branch. Rewriting published history on a public repo would break every
open PR and every contributor's clone, for no confidentiality gain. Rotation plus branch deletion
is the better trade.

---

## 8. Hardening already applied in this change

- `.gitignore` now blocks all `.env*` variants (`!.env.example` preserved), so no future
  `.env.local` can be staged by accident — the gap that made the original exposure possible.
- `.git-rewrite` is ignored, so rewrite leftovers cannot be committed.
- Editor/OS cruft, build and coverage output, logs, `.vercel` and `.turbo` are ignored, shrinking
  the surface for accidental commits of local artifacts.
