
## Data integrity & audit
- Business records (emission_sources, reduction_actions/targets, production_data, period_entries, verification_certificates) are cancelled via `deleted_at`/`deleted_by` (src/lib/softDelete.ts), never deleted; DELETE is revoked for app roles. Why: ISO 9001 7.5 / IATF retention.
- Every read of those tables filters `.is("deleted_at", null)`; upserts spread `ACTIVE_STAMP` so a cancelled row with the same unique key is reactivated. Why: unique keys (org+year, period) would otherwise collide.
- Audit trail is written only by the DB trigger `log_inventory_change` into `audit_logs` (immutable, with organization_id); never insert audit rows from the client. Why: tamper-proof trail.
- Invitations are revoked via `revoked_at`, not deleted; status logic lives in src/lib/invitations.ts.

## Branding & import
- Org logo lives in private bucket `org-logos` at `<orgId>/logo-<ts>.<ext>`, path in organizations.logo_path; PDF loads it via src/lib/orgLogo.ts. Never hardcode a customer's logo.
- Spreadsheet import uses the standardized "Importacao" sheet parsed by src/lib/importSources.ts (pure, tested); xlsx is dynamically imported to keep it out of the main bundle.
