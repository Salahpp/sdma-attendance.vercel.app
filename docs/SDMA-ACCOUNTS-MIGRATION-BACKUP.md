# SDMA Accounts – Zoho Migration and Backup Runbook

## Scope
Integrated into SDMA Office OS v2. INR and non-GST. Zoho records are copied to an import staging area first; no source record is edited or deleted.

## Zoho migration
1. Connect the Zoho Books organization using the existing OAuth connection.
2. Open Accounts → Zoho Migration → Import Zoho Books data.
3. Contacts, invoices, bills, expenses, customer/vendor payments and chart of accounts are copied to a migration batch.
4. Review staged payloads and row counts before mapping to live ledgers.
5. Reconcile opening balances and bank balances against Zoho as of the agreed cutover date.
6. Verify receivables, payables and profit/loss totals before approving cutover.
7. Keep Zoho Books as a read-only archive until sign-off.

## Backup policy
- In-app JSON export is a portable finance snapshot, not a full PostgreSQL backup.
- Store a copy outside the device used to download it.
- Supabase managed daily backups depend on the project plan. Free projects need scheduled off-site exports.
- Production automation requires a scheduled trusted server job, a server-only database connection string, encrypted database dump, private off-site storage, checksum and retention metadata.
- Never commit database passwords, service-role keys or Zoho refresh tokens.
- Test restoration in a separate staging project before relying on backups.

## Controls
- Journal entries must balance before posting.
- Correct posted entries with reversals rather than deletion.
- Finance access is limited to CEO, Operations Manager and Accounts roles.
- Reconcile bank and cash monthly. GST calculation is disabled.
