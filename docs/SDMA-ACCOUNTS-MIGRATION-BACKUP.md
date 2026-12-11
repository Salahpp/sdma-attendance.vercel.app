# SDMA Accounts – Zoho Migration and Backup Runbook

## Scope
Integrated into SDMA Office OS v2. INR and non-GST. Zoho records are copied to a migration staging area first; no source record is edited or deleted.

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
- The repository includes a daily encrypted PostgreSQL backup workflow. It runs at 02:00 India time after the workflow is merged into the repository's default branch; it can also be started manually.
- Configure these GitHub Actions repository secrets before enabling the workflow: SUPABASE_DB_URL (database connection string, preferably the session pooler URI), BACKUP_ENCRYPTION_PASSPHRASE (strong unique passphrase), SUPABASE_URL (project API URL), and SUPABASE_SERVICE_ROLE_KEY (server-only service role key).
- The workflow encrypts the dump with AES-256 and stores it as a private GitHub Actions artifact for 90 days. The backup history is recorded in SDMA Accounts.
- PostgreSQL dumps contain database records and Storage metadata, but do not contain the actual files stored in Supabase Storage. Accounting receipt/document objects need a separate object-storage mirror before treating the backup policy as complete.
- Test restoration into a separate staging project before relying on backups. Preserve the encryption passphrase separately; without it the archive cannot be decrypted.
- Never commit database passwords, service-role keys or Zoho refresh tokens.

## Controls
- Journal entries must balance before posting.
- Correct posted entries with reversal entries rather than deletion.
- Finance access is limited to CEO, Operations Manager and Accounts roles.
- Reconcile bank and cash monthly. GST calculation is disabled.
