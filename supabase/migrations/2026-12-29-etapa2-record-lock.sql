-- Etapa 2 — Bloqueo total por registro (record_locked), ADITIVO y de bajo riesgo.
-- NO modifica ni elimina ninguna policy existente: solo agrega una columna y
-- policies RESTRICTIVE (se combinan con AND) que bloquean la ESCRITURA de filas
-- ya bloqueadas. Todo lo que hoy funciona (SELECT/INSERT/UPDATE pre-firma) queda
-- intacto. El service_role (desktop/admin) tiene BYPASSRLS → reabrir siempre anda.
-- Spec: docs/superpowers/specs/2026-12-29-etapa2-bloqueo-servidor-design.md (cannapps-desktop)
-- Rollback: DROP de las 5 policies *_block_* (la columna puede quedar, es inofensiva).

-- 1) Columna de bloqueo por fila
alter table public.patients add column if not exists record_locked boolean not null default false;
alter table public.doctors  add column if not exists record_locked boolean not null default false;

-- 2) PATIENTS / DOCTORS: restrictiva que impide editar una fila ya bloqueada.
--    USING evalúa la fila EXISTENTE (permite la transición a locked=true al firmar);
--    WITH CHECK (true) deja pasar la fila nueva (no bloquea el acto de firmar).
create policy patients_block_locked_update on public.patients
  as restrictive for update using (record_locked = false) with check (true);

create policy doctors_block_locked_update on public.doctors
  as restrictive for update using (record_locked = false) with check (true);

-- 3) DOCUMENTS: restrictivas que bloquean insert/update/delete cuando el paciente
--    padre está bloqueado. El SELECT no se toca (el paciente sigue viendo sus docs).
create policy documents_block_insert_when_locked on public.documents
  as restrictive for insert
  with check (not exists (select 1 from public.patients p where p.id = documents.patient_id and p.record_locked));

create policy documents_block_update_when_locked on public.documents
  as restrictive for update
  using (not exists (select 1 from public.patients p where p.id = documents.patient_id and p.record_locked));

create policy documents_block_delete_when_locked on public.documents
  as restrictive for delete
  using (not exists (select 1 from public.patients p where p.id = documents.patient_id and p.record_locked));
