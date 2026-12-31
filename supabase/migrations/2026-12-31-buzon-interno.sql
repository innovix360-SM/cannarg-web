-- Buzón interno: mesa de ayuda (casilla compartida) + mensajería genérica uid-based.

create table if not exists support_desk (
  id uuid primary key,
  name text not null default 'Mesa de ayuda',
  created_at timestamptz not null default now()
);
alter table support_desk enable row level security;
do $$ begin
  create policy support_desk_read on support_desk for select using (true);
exception when duplicate_object then null; end $$;

create table if not exists inbox_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id text not null,
  sender_id uuid not null,
  sender_role text not null check (sender_role in ('paciente','medico','mesa_ayuda')),
  sender_name text,
  recipient_id uuid not null,
  recipient_role text not null check (recipient_role in ('paciente','medico','mesa_ayuda')),
  recipient_name text,
  content text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists inbox_messages_conv_idx on inbox_messages (conversation_id, created_at);
create index if not exists inbox_messages_recipient_idx on inbox_messages (recipient_id, is_read);

alter table inbox_messages enable row level security;
do $$ begin
  create policy inbox_select on inbox_messages for select
    using (sender_id = auth.uid() or recipient_id = auth.uid());
exception when duplicate_object then null; end $$;
do $$ begin
  create policy inbox_insert on inbox_messages for insert
    with check (sender_id = auth.uid());
exception when duplicate_object then null; end $$;
do $$ begin
  create policy inbox_update on inbox_messages for update
    using (sender_id = auth.uid() or recipient_id = auth.uid());
exception when duplicate_object then null; end $$;

-- Realtime
do $$ begin
  alter publication supabase_realtime add table inbox_messages;
exception when duplicate_object then null; end $$;
