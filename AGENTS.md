
## Data integrity & audit
- Business records (emission_sources, reduction_actions/targets, production_data, period_entries, verification_certificates) are cancelled via `deleted_at`/`deleted_by` (src/lib/softDelete.ts), never deleted; DELETE is revoked for app roles. Why: ISO 9001 7.5 / IATF retention.
- Every read of those tables filters `.is("deleted_at", null)`; upserts spread `ACTIVE_STAMP` so a cancelled row with the same unique key is reactivated. Why: unique keys (org+year, period) would otherwise collide.
- Audit trail is written only by the DB trigger `log_inventory_change` into `audit_logs` (immutable, with organization_id); never insert audit rows from the client. Why: tamper-proof trail.
- Invitations are revoked via `revoked_at`, not deleted; status logic lives in src/lib/invitations.ts.

## Branding & import
- Org logo lives in private bucket `org-logos` at `<orgId>/logo-<ts>.<ext>`, path in organizations.logo_path; PDF loads it via src/lib/orgLogo.ts. Never hardcode a customer's logo.
- Spreadsheet import uses the standardized "Importacao" sheet parsed by src/lib/importSources.ts (pure, tested); xlsx is dynamically imported to keep it out of the main bundle.

## AI reduction advice
- Run Gateway inference only in `recommend-reductions`, reading active inventory rows with the caller's JWT and server-validated organization write access; never accept client inventory totals. Why: organization isolation and trustworthy recommendations.
- Keep the advice contract and baseline aggregation in the function's pure `contracts.ts`, shared with frontend validation and tests; recommendations remain advisory and do not mutate inventory records. Why: consistent validation without automatic business changes.
- Generate Gateway model declarations for both the app and the function; use the function's Deno import map for the pinned server SDK. Why: model-specific types and deployable imports.
- Calculate advisory annual scenarios in the shared pure contract from server-read category totals, explicit action rates and production assumptions; use linear implementation and maximum overlapping category rates, never sum them. Why: reproducible intensity estimates without double counting or altering inventory records.

## Public inventory demonstrations
- Keep public aggregate inventories and hypothetical projections in the isolated authenticated demonstration route, with in-memory adjustments and no business writes or AI calls; reuse the shared scenario engine and emissions charts only for display. Why: demonstrate numerical behavior without seeding fictional production records or claiming category/gas detail, verified projections or invented production denominators.

## Client management
- Client profiles reuse organizations, existing membership RLS, creator ownership triggers and the existing invitation screen; keep the authenticated clients route independent of super-admin access and never create duplicate client or inventory records. Why: support day-to-day client onboarding without elevating privileges or splitting the source of truth.
- Client reports load active rows using an explicit organization query key, constrain report years to the client's inventory years and reuse the existing PDF/logo pipeline; never change the globally selected organization just to preview a report. Why: prevent cross-client or stale data from entering personalized reports.
- Render PDF previews with lazy-loaded pdf.js and its package-matched Vite worker, downloading the prepared Blob on a separate click. Why: show every page on mobile without depending on native iframe PDF support or losing download activation.

## Entry & onboarding
- `/` shows the public presentation page to visitors and the inventory to signed-in people; where a signed-in person without an open company goes (first-company setup vs. selector) and which post-sign-in return paths are accepted live in the pure src/lib/entryRoute.ts. Why: one tested rule keeps self-signup, invitations and super admins from landing on the wrong screen or following external redirects.

## Emission math
- Every emission value is computed by the pure, tested src/lib/emissionMath.ts, never inline in a form or table: the factor unit's mass prefix decides the kg→t conversion, a per-year factor stored in `years` wins over the source factor, and combustion splits biogenic CO₂ into its own source. Why: forms, inline edits, imports and period entries once disagreed by 1000×.
- Scope 2 dual reporting is centralized in pure, tested src/lib/scope2.ts: location stays in `emission`/`emissionFactor`, market uses `marketEmission`/`marketEmissionFactor` plus evidence, market totals stay null with incomplete coverage, and legacy market-only rows are normalized on read with annual grid factors. Why: both methods must share activity without double counting, silent fallbacks or rewriting historical records.
