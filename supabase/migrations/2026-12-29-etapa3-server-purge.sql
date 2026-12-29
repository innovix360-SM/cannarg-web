-- Etapa 3 — Borrado del servidor tras custodia local (minimización de datos).
-- ADITIVO y de bajo riesgo: agrega dos columnas de estado y policies RESTRICTIVE
-- (se combinan con AND, igual que Etapa 2) que impiden a la anon key modificar una
-- fila ya purgada. NO modifica ni elimina policies existentes. El service_role
-- (desktop/admin) tiene BYPASSRLS → la purga y cualquier corrección siguen andando.
-- Spec: docs/superpowers/specs/2026-12-29-etapa3-borrado-servidor-design.md (cannapps-desktop)
-- Rollback: DROP de las 2 policies *_block_purged_update (las columnas pueden quedar,
-- son inofensivas).

-- 1) Columnas de estado de purga por fila
alter table public.patients add column if not exists server_purged boolean not null default false;
alter table public.patients add column if not exists purged_at timestamptz;
alter table public.doctors  add column if not exists server_purged boolean not null default false;
alter table public.doctors  add column if not exists purged_at timestamptz;

-- 2) PATIENTS / DOCTORS: restrictiva que impide editar una fila ya purgada desde
--    el cliente (anon key). USING evalúa la fila EXISTENTE; WITH CHECK (true) no
--    agrega condición extra sobre la fila nueva. El service_role bypassa esto.
create policy patients_block_purged_update on public.patients
  as restrictive for update using (server_purged = false) with check (true);

create policy doctors_block_purged_update on public.doctors
  as restrictive for update using (server_purged = false) with check (true);
