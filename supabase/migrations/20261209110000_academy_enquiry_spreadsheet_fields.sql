alter table public.academy_enquiries
  add column if not exists whatsapp boolean not null default false,
  add column if not exists audience text,
  add column if not exists campaign text,
  add column if not exists lead_temp text not null default 'Warm',
  add column if not exists batch_pref text,
  add column if not exists demo_booked boolean not null default false,
  add column if not exists demo_date date,
  add column if not exists fee_quoted numeric(12,2),
  add column if not exists enrolled boolean not null default false;
create index if not exists academy_enquiries_status_followup_idx on public.academy_enquiries(status,next_follow_up_at);
create index if not exists academy_enquiries_created_at_idx on public.academy_enquiries(created_at desc);