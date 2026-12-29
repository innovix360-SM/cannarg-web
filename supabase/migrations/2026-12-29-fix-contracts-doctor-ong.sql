-- Fixes para habilitar el contrato de vinculación médico-ONG (doctor_ong).
-- Aplicados a prod (cwewpvlhhgujmbazacqm) el 2026-12-29 mientras se probaba el
-- alta de médicos en granespirituseeds.com.

-- 1) El check de `type` no incluía los tipos médico-ONG / paciente-ONG ni la
--    declaración jurada de domicilio que el cliente (src/lib/contracts.js) usa.
alter table public.contracts drop constraint contracts_type_check;
alter table public.contracts add constraint contracts_type_check check (type = any (array[
  'cesion_derechos'::text,
  'reprocann_consent'::text,
  'consentimiento_bilateral'::text,
  'formulario_incorporacion'::text,
  'declaracion_jurada_domicilio'::text,
  'doctor_ong'::text,
  'patient_ong'::text
]));

-- 2) `contracts.patient_id` es en realidad el FIRMANTE (auth.uid()), que puede ser
--    un paciente O un médico. El FK apuntaba solo a patients(id), por lo que un
--    médico (que vive en doctors, no en patients) no podía firmar. Se reapunta a
--    profiles(id), que existe para todo usuario autenticado. Seguro: todo
--    patient_id que estaba en patients también existe en profiles (patients.id →
--    profiles.id). Verificado: 0 contratos huérfanos respecto a profiles.
alter table public.contracts drop constraint contracts_patient_id_fkey;
alter table public.contracts add constraint contracts_patient_id_fkey
  foreign key (patient_id) references public.profiles(id) on delete cascade;
