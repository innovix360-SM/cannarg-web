-- Evolución post-turno (texto libre) y renovaciones de tratamiento (seguimiento).
-- El desktop (service_role) puede leer todo.
create table if not exists clinical_entries (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null,
  doctor_id uuid not null,
  appointment_id uuid,
  kind text not null check (kind in ('evolucion','renovacion')),
  note text,
  created_at timestamptz not null default now()
);

create index if not exists clinical_entries_patient_idx on clinical_entries (patient_id, created_at desc);

alter table clinical_entries enable row level security;

do $$ begin
  create policy clinical_doctor_all on clinical_entries for all
    using (doctor_id = auth.uid()) with check (doctor_id = auth.uid());
exception when duplicate_object then null; end $$;

do $$ begin
  create policy clinical_patient_select on clinical_entries for select
    using (patient_id = auth.uid());
exception when duplicate_object then null; end $$;
