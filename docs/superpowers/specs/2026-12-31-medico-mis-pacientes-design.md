# Médico: Mis Pacientes (historia clínica, evolución, renovación, control, informe) — Diseño

Fecha: 2026-12-31
Repo: cannarg-web

## Intención y por qué
Dar al médico un módulo para gestionar a sus pacientes: ver su historia clínica,
registrar evolución post-turno, llevar el seguimiento de renovación del tratamiento
(cada 3 meses) y el control anual, y generar un informe PDF con toda la info.

## Decisiones del usuario (2026-12-31)
- **Renovar tratamiento** = seguimiento nomás: registra la renovación y corre la fecha 3
  meses. NO genera una nueva receta firmada.
- **Informe** = PDF con todo, **solo el médico** lo genera. El **desktop también puede
  verlo** ⇒ los datos clínicos viven en Supabase (no solo en el cliente).
- **Evolución** = texto libre.
- (Proposals aceptadas) "Próximo control" = último turno completado + 1 año, con alerta.
- **Ajuste por RLS:** la policy `patients_doctor_select` solo deja al médico SELECT
  pacientes donde `patients.doctor_id = él`. Como `complete_appointment` ya setea
  `doctor_id` al completar el turno, **"Mis Pacientes" = `patients.doctor_id = este
  médico`** (el paciente aparece al completarse su primer turno; antes está en Turnos).

## Objetivos
1. Nuevo tab **"Mis Pacientes"** en DoctorDashboard: listado con acceso a cada ficha.
2. Ficha de paciente (vista del médico): datos + **historia clínica** (de la receta ya
   cargada en el consentimiento + condición médica) + **evolución** (lista + alta).
3. **Cargar evolución post-turno**: textarea → guarda una entrada de evolución.
4. **Renovar tratamiento**: botón que registra una renovación (seguimiento); muestra
   próxima renovación = base + 3 meses.
5. **Próximo control (1 año)**: fecha calculada (último turno completado + 1 año) + aviso.
6. **Informe PDF**: botón "Generar informe" → PDF con datos + historia clínica + recetas
   + evolución + fechas de control/renovación. Solo el médico.

## No-objetivos
- No nueva receta firmada en la renovación (es solo seguimiento).
- No tocar el buzón de mensajes (feature aparte, parkeada).
- Generación de PDF en el desktop: fuera de alcance acá (el desktop lee los datos de
  Supabase y arma lo suyo). Acá se guarda la data + se genera el PDF web.

## Enfoque (técnico)
### DB
- Tabla nueva `clinical_entries`: `id uuid pk default gen_random_uuid()`, `patient_id
  uuid`, `doctor_id uuid`, `appointment_id uuid null`, `kind text check in
  ('evolucion','renovacion')`, `note text`, `created_at timestamptz default now()`.
- RLS: `ENABLE`. Policies:
  - `clinical_doctor_all` PERMISSIVE ALL: `doctor_id = auth.uid()` (using+check).
  - `clinical_patient_select` PERMISSIVE SELECT: `patient_id = auth.uid()` (el paciente
    puede leer su evolución; no escribe).
  - `service_role` (desktop) bypassa RLS → puede leer todo.
- Derivados (no columnas):
  - Inicio de tratamiento = primer turno `completed` del paciente con el médico.
  - Próxima renovación = `max(inicio, última 'renovacion'.created_at) + 3 meses`.
  - Próximo control = `último turno completed.scheduled_at + 1 año`.

### UI (`DoctorDashboard.jsx`)
- Tab nuevo "Mis Pacientes" (`PacientesTab`).
- `PacientesTab`: query de pacientes = `patients.doctor_id = doctor.id` ∪ pacientes
  distintos de `appointments` del médico. Lista con nombre/afiliado/programa/estado →
  seleccionar abre la ficha.
- Ficha (`PacienteDetalle`): 
  - **Datos personales** + **Historia clínica**: de la `prescription_data` /
    `final_document_text` del consentimiento bilateral firmado + `medical_condition`.
  - **Seguimiento**: próxima renovación (+ botón "Renovar tratamiento" → inserta
    `kind='renovacion'`), próximo control (fecha + aviso si ≤30 días).
  - **Evolución**: lista de entradas `kind='evolucion'` (fecha + texto) + form "Cargar
    evolución" (textarea → inserta, opcional `appointment_id` del último turno).
  - **Informe**: botón "Generar informe PDF" → arma un div/estructura con todo y usa
    `jspdf` (+ `html2canvas` si conviene) para descargar el PDF.

### Datos de historia clínica
- Leer del paciente: `patients` (datos + medical_condition) + `contracts`
  (`type='consentimiento_bilateral'`, `prescription_data`/`final_document_text`).

## Qué queda a criterio del builder
- Layout/estética de la ficha y del informe PDF (seguir estilo existente).
- Copy de avisos (control próximo, sin evolución, etc.).
