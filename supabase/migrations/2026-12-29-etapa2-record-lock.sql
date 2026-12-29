-- Etapa 2 — Bloqueo total por registro (record_locked) + RLS por comando.
-- No borra datos: agrega columna y reemplaza las policies de escritura propia
-- de patients/doctors/documents. SELECT propio se conserva; el service_role
-- (desktop/admin) bypassa RLS y puede escribir/reabrir siempre.
-- Spec: docs/superpowers/specs/2026-12-29-etapa2-bloqueo-servidor-design.md (cannapps-desktop)

-- 1) Columna de bloqueo por fila
alter table public.patients add column if not exists record_locked boolean not null default false;
alter table public.doctors  add column if not exists record_locked boolean not null default false;

-- 2) PATIENTS: reemplazar patients_own (ALL) por policies por comando
drop policy if exists patients_own on public.patients;

create policy patients_select_own on public.patients
  for select using (auth.uid() = id);

create policy patients_insert_own on public.patients
  for insert with check (auth.uid() = id);

-- UPDATE propio solo si NO está bloqueado. WITH CHECK no exige record_locked=false,
-- así el paciente puede pasar su propio registro a locked=true al firmar; una vez
-- bloqueado, el USING (sobre la fila actual) ya no lo deja volver a editar.
create policy patients_update_own on public.patients
  for update using (auth.uid() = id and record_locked = false)
  with check (auth.uid() = id);

-- 3) DOCTORS: reemplazar doctors_own_write (ALL) por policies por comando.
-- SELECT de todos los médicos ya lo cubre doctors_select_all (se conserva).
drop policy if exists doctors_own_write on public.doctors;

create policy doctors_insert_own on public.doctors
  for insert with check (auth.uid() = id);

create policy doctors_update_own on public.doctors
  for update using (auth.uid() = id and record_locked = false)
  with check (auth.uid() = id);

-- 4) DOCUMENTS: reemplazar documents_patient (ALL). SELECT propio + escritura
-- bloqueable según el lock del paciente padre. documents_doctor_select se conserva.
drop policy if exists documents_patient on public.documents;

create policy documents_select_own on public.documents
  for select using (auth.uid() = patient_id);

create policy documents_insert_own on public.documents
  for insert with check (
    auth.uid() = patient_id
    and not exists (select 1 from public.patients p where p.id = documents.patient_id and p.record_locked)
  );

create policy documents_update_own on public.documents
  for update using (
    auth.uid() = patient_id
    and not exists (select 1 from public.patients p where p.id = documents.patient_id and p.record_locked)
  );

create policy documents_delete_own on public.documents
  for delete using (
    auth.uid() = patient_id
    and not exists (select 1 from public.patients p where p.id = documents.patient_id and p.record_locked)
  );
