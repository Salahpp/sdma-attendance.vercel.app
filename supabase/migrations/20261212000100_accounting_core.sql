-- Additive SDMA Office OS accounting schema; existing operational tables are preserved.
create sequence if not exists public.accounting_journal_number_seq;
create sequence if not exists public.accounting_invoice_number_seq;
create table if not exists public.accounting_accounts (
 id uuid primary key default gen_random_uuid(), code text not null unique, name text not null,
 account_type text not null check(account_type in ('asset','liability','equity','income','expense')),
 normal_balance text not null check(normal_balance in ('debit','credit')),
 is_system boolean not null default false, is_active boolean not null default true, created_at timestamptz not null default now()
);
create table if not exists public.accounting_contacts (
 id uuid primary key default gen_random_uuid(), contact_type text not null default 'customer' check(contact_type in ('customer','vendor','both')),
 display_name text not null, email text, phone text, tax_reference text, opening_balance numeric(14,2) not null default 0,
 notes text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.accounting_invoices (
 id uuid primary key default gen_random_uuid(),
 invoice_number text not null unique default ('SDMA-'||to_char(current_date,'YY')||'-'||lpad(nextval('public.accounting_invoice_number_seq')::text,5,'0')),
 contact_id uuid references public.accounting_contacts(id), client_id uuid references public.clients(id),
 invoice_date date not null default (now() at time zone 'Asia/Kolkata')::date, due_date date,
 status text not null default 'draft' check(status in ('draft','sent','partially_paid','paid','overdue','void')),
 subtotal numeric(14,2) not null default 0 check(subtotal>=0), total numeric(14,2) not null default 0 check(total>=0),
 amount_paid numeric(14,2) not null default 0 check(amount_paid>=0), currency text not null default 'INR' check(currency='INR'),
 notes text, source_system text, external_id text, created_by uuid references public.profiles(id),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), check(amount_paid<=total)
);
create table if not exists public.accounting_invoice_items (
 id uuid primary key default gen_random_uuid(), invoice_id uuid not null references public.accounting_invoices(id) on delete cascade,
 description text not null, quantity numeric(12,3) not null default 1 check(quantity>0),
 unit_price numeric(14,2) not null default 0 check(unit_price>=0), line_total numeric(14,2) not null default 0 check(line_total>=0),
 created_at timestamptz not null default now()
);
create table if not exists public.accounting_invoice_payments (
 id uuid primary key default gen_random_uuid(), invoice_id uuid not null references public.accounting_invoices(id),
 payment_date date not null default (now() at time zone 'Asia/Kolkata')::date, amount numeric(14,2) not null check(amount>0),
 payment_method text not null default 'Bank transfer', reference text, notes text,
 created_by uuid references public.profiles(id), created_at timestamptz not null default now()
);
create table if not exists public.accounting_journal_entries (
 id uuid primary key default gen_random_uuid(),
 entry_number text not null unique default ('JE-'||to_char(current_date,'YY')||'-'||lpad(nextval('public.accounting_journal_number_seq')::text,6,'0')),
 entry_date date not null default (now() at time zone 'Asia/Kolkata')::date, memo text not null,
 source_type text not null default 'manual', source_id uuid,
 status text not null default 'draft' check(status in ('draft','posted','reversed')),
 created_by uuid references public.profiles(id), posted_at timestamptz, created_at timestamptz not null default now()
);
create table if not exists public.accounting_journal_lines (
 id uuid primary key default gen_random_uuid(), journal_entry_id uuid not null references public.accounting_journal_entries(id) on delete cascade,
 account_id uuid not null references public.accounting_accounts(id), description text,
 debit numeric(14,2) not null default 0 check(debit>=0), credit numeric(14,2) not null default 0 check(credit>=0),
 created_at timestamptz not null default now(), check((debit>0 and credit=0) or (credit>0 and debit=0))
);
create table if not exists public.accounting_bank_accounts (
 id uuid primary key default gen_random_uuid(), name text not null, bank_name text, account_number_masked text,
 account_id uuid references public.accounting_accounts(id), opening_balance numeric(14,2) not null default 0,
 is_active boolean not null default true, created_at timestamptz not null default now()
);
create table if not exists public.accounting_bank_transactions (
 id uuid primary key default gen_random_uuid(), bank_account_id uuid not null references public.accounting_bank_accounts(id),
 transaction_date date not null, description text not null, reference text,
 direction text not null check(direction in ('debit','credit')), amount numeric(14,2) not null check(amount>0),
 reconciliation_status text not null default 'unmatched' check(reconciliation_status in ('unmatched','matched','ignored')),
 journal_entry_id uuid references public.accounting_journal_entries(id), import_batch_id uuid, created_at timestamptz not null default now()
);
create table if not exists public.accounting_import_batches (
 id uuid primary key default gen_random_uuid(), source_system text not null default 'zoho_books', organization_name text,
 status text not null default 'staged' check(status in ('running','staged','completed','failed')),
 row_count integer not null default 0, imported_count integer not null default 0, skipped_count integer not null default 0,
 error_count integer not null default 0, source_filename text, checksum text, metadata jsonb not null default '{}'::jsonb,
 imported_by uuid references public.profiles(id), created_at timestamptz not null default now(), completed_at timestamptz
);
create table if not exists public.accounting_import_rows (
 id uuid primary key default gen_random_uuid(), batch_id uuid not null references public.accounting_import_batches(id) on delete cascade,
 source_entity text not null, external_id text, raw_data jsonb not null,
 row_status text not null default 'staged' check(row_status in ('staged','imported','skipped','error')),
 target_table text, target_id uuid, error_message text, created_at timestamptz not null default now(),
 unique(batch_id,source_entity,external_id)
);
create table if not exists public.accounting_backup_runs (
 id uuid primary key default gen_random_uuid(), backup_type text not null default 'manual' check(backup_type in ('manual','scheduled','external')),
 status text not null default 'completed' check(status in ('running','completed','failed')),
 storage_path text, checksum text, file_size_bytes bigint, table_count integer not null default 0, row_count integer not null default 0,
 initiated_by uuid references public.profiles(id), notes text, started_at timestamptz not null default now(), completed_at timestamptz
);
create index if not exists accounting_invoices_date_idx on public.accounting_invoices(invoice_date desc);
create index if not exists accounting_journal_entries_date_idx on public.accounting_journal_entries(entry_date desc);
create index if not exists accounting_journal_lines_entry_idx on public.accounting_journal_lines(journal_entry_id);
create index if not exists accounting_bank_transactions_date_idx on public.accounting_bank_transactions(transaction_date desc);
create index if not exists accounting_import_rows_batch_idx on public.accounting_import_rows(batch_id);
do $$
declare t text;
begin
 foreach t in array array['accounting_accounts','accounting_contacts','accounting_invoices','accounting_invoice_items','accounting_invoice_payments','accounting_journal_entries','accounting_journal_lines','accounting_bank_accounts','accounting_bank_transactions','accounting_import_batches','accounting_import_rows','accounting_backup_runs'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('grant select,insert,update,delete on public.%I to authenticated',t);
  execute format('drop policy if exists %I on public.%I',t||'_finance_access',t);
  execute format('create policy %I on public.%I for all to authenticated using (public.taskpro_can_view_finance()) with check (public.taskpro_can_view_finance())',t||'_finance_access',t);
 end loop;
end $$;
grant usage,select on sequence public.accounting_journal_number_seq to authenticated;
grant usage,select on sequence public.accounting_invoice_number_seq to authenticated;
create or replace function public.accounting_post_journal_entry(p_entry_id uuid)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare v_debit numeric(14,2); v_credit numeric(14,2); v_status text;
begin
 if not public.taskpro_can_view_finance() then raise exception 'Finance permission required'; end if;
 select status into v_status from public.accounting_journal_entries where id=p_entry_id for update;
 if not found then raise exception 'Journal entry not found'; end if;
 if v_status<>'draft' then raise exception 'Only draft entries can be posted'; end if;
 select coalesce(sum(debit),0),coalesce(sum(credit),0) into v_debit,v_credit from public.accounting_journal_lines where journal_entry_id=p_entry_id;
 if v_debit<=0 or v_debit<>v_credit then raise exception 'Journal entry is not balanced (debit %, credit %)',v_debit,v_credit; end if;
 update public.accounting_journal_entries set status='posted',posted_at=now() where id=p_entry_id;
 return jsonb_build_object('id',p_entry_id,'status','posted','debit',v_debit,'credit',v_credit);
end; $$;
revoke all on function public.accounting_post_journal_entry(uuid) from public,anon;
grant execute on function public.accounting_post_journal_entry(uuid) to authenticated;
insert into public.accounting_accounts(code,name,account_type,normal_balance,is_system) values
('1000','Cash on Hand','asset','debit',true),('1010','Bank Account','asset','debit',true),
('1100','Accounts Receivable','asset','debit',true),('2000','Accounts Payable','liability','credit',true),
('3000','Owner Capital','equity','credit',true),('3100','Retained Earnings','equity','credit',true),
('4000','Digital Marketing Services','income','credit',true),('4010','Creative & Production Income','income','credit',true),
('5000','Staff Salary Expense','expense','debit',true),('5100','Office Rent & Utilities','expense','debit',true),
('5200','Advertising & Marketing Expense','expense','debit',true),('5300','Software & Subscriptions','expense','debit',true),
('5400','Travel & Office Expense','expense','debit',true),('5900','Other Operating Expenses','expense','debit',true)
on conflict(code) do nothing;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('accounting-documents','accounting-documents',false,10485760,array['application/pdf','image/jpeg','image/png','image/webp']) on conflict(id) do nothing;
drop policy if exists "accounting documents finance read" on storage.objects;
drop policy if exists "accounting documents finance insert" on storage.objects;
drop policy if exists "accounting documents finance delete" on storage.objects;
create policy "accounting documents finance read" on storage.objects for select to authenticated using(bucket_id='accounting-documents' and public.taskpro_can_view_finance());
create policy "accounting documents finance insert" on storage.objects for insert to authenticated with check(bucket_id='accounting-documents' and public.taskpro_can_view_finance());
create policy "accounting documents finance delete" on storage.objects for delete to authenticated using(bucket_id='accounting-documents' and public.taskpro_can_view_finance());
