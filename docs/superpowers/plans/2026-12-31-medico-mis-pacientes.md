# Médico: Mis Pacientes — Plan

> REQUIRED SUB-SKILL: superpowers:executing-plans (native).

**Goal:** Tab "Mis Pacientes" en DoctorDashboard con ficha (historia clínica), evolución post-turno (texto libre), renovación de tratamiento (seguimiento, +3 meses), próximo control (+1 año) e informe PDF (solo médico).

**Spec:** `docs/superpowers/specs/2026-12-31-medico-mis-pacientes-design.md`

## Global Constraints
- "Mis Pacientes" = `patients.doctor_id = doctor.id` (RLS `patients_doctor_select`).
- Datos clínicos en Supabase (`clinical_entries`) → el desktop los puede leer.
- Informe PDF solo lo genera el médico (client-side, jspdf).
- Renovación = seguimiento (sin nueva firma).

## Review Focus
- Médico sin pacientes asignados → lista vacía con estado, no rompe. (T2)
- Paciente sin consentimiento firmado → historia clínica muestra "sin datos", no rompe. (T3)
- Cargar evolución vacía → botón deshabilitado, no inserta. (T3)
- Próximo control / renovación sin turnos completados → muestra "—"/"a definir", no rompe. (T3)

---

### Task 1: DB `clinical_entries`
**Files:** Create `supabase/migrations/2026-12-31-clinical-entries.sql`
- [ ] Crear tabla `clinical_entries(id uuid pk default gen_random_uuid(), patient_id uuid, doctor_id uuid, appointment_id uuid, kind text check (kind in ('evolucion','renovacion')), note text, created_at timestamptz default now())`. Index por `patient_id`.
- [ ] RLS enable + policies: `clinical_doctor_all` ALL `doctor_id=auth.uid()` (using+check); `clinical_patient_select` SELECT `patient_id=auth.uid()`.
- [ ] Aplicar (apply_migration) + verificar tabla/policies.
- [ ] Commit.

### Task 2: Tab "Mis Pacientes" + lista
**Files:** Modify `src/pages/DoctorDashboard.jsx`
- [ ] Registrar tab `pacientes` ("Mis Pacientes") en la barra de tabs + render `<PacientesTab doctor={doctor} />`.
- [ ] `PacientesTab`: query `supabase.from('patients').select('*').eq('doctor_id', doctor.id)`. Lista de cards (nombre, afiliado, programa, estado). Estado vacío si no hay. Al click → setSelected(patient) y mostrar `<PacienteDetalle patient doctor onBack />`.
- [ ] `npm run build` OK. Commit.

### Task 3: Ficha del paciente (historia + evolución + seguimiento)
**Files:** Modify `src/pages/DoctorDashboard.jsx` (componente `PacienteDetalle`)
- [ ] Datos personales (del patient) + Historia clínica: query `contracts` (`patient_id`, `type='consentimiento_bilateral'`) → mostrar `prescription_data` (historia_clinica, patologia, dosis, etc.) + `patient.medical_condition`; "Sin datos" si no hay.
- [ ] Seguimiento: query turnos `completed` del paciente+médico (para inicio y último). Próxima renovación = max(inicio, última 'renovacion') + 3 meses; botón "Renovar tratamiento" → insert `kind='renovacion'`. Próximo control = último completado + 1 año; aviso si ≤30 días.
- [ ] Evolución: query `clinical_entries` kind='evolucion' (desc) → lista fecha+texto; form "Cargar evolución" (textarea → insert, `appointment_id` = último turno si hay). Botón deshabilitado si vacío.
- [ ] `npm run build` OK. Commit.

### Task 4: Informe PDF
**Files:** Create `src/lib/patientReport.js`; Modify `src/pages/DoctorDashboard.jsx`
- [ ] `generatePatientReport({ patient, prescription, evoluciones, renovaciones, proximoControl, proximaRenovacion })` usando `jspdf`: secciones datos / historia clínica / recetas / evolución / fechas; descarga `informe_<afiliado>.pdf`.
- [ ] Botón "Generar informe PDF" en `PacienteDetalle` → junta la data y llama al generador.
- [ ] `npm run build` OK. Commit.

## Verificación final
- [ ] `npm run build` limpio; archivos tocados sin lint nuevo.
- [ ] Smoke: médico demo → Mis Pacientes → ficha → cargar evolución, renovar, generar PDF.
