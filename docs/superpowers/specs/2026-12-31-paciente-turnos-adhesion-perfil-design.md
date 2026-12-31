# Paciente: turnos → activo, adhesión por tier, perfil bloqueado — Diseño

Fecha: 2026-12-31
Repo: cannarg-web

## Intención y por qué
Completar el recorrido del paciente en la web: reservar turno → verlo en Inicio →
que el médico lo marque como atendido → Inicio pasa a "perfil activo y vinculado al
programa" con un resumen. Sumar tipos de afiliación (Bronce/Plata/Oro) elegibles, y
dejar el perfil como solo-lectura.

## Decisiones del usuario (2026-12-31)
- Tipos de afiliación: dejar la **estructura armada** con precios/beneficios
  **placeholder** (se completan después).
- Cambio de plan: **solo elegir y guardar** (sin pago).
- Aprobación del admin (desktop) = validación de cuenta: **queda igual, no se toca**.
- Médico marca el turno **completado** → Inicio muestra "activo y vinculado".
- **Médico de cabecera = el médico del turno** completado.
- **La fila del paciente NO la edita el paciente**; los cambios del **admin o del médico
  SÍ deben impactar** (persistir). El único self-service del paciente es el tier de
  afiliación (acción acotada, no edición libre de la fila).

## Objetivos
1. **Inicio pendiente** (`PatientStatusScreen`): si hay turno reservado, mostrarlo con
   fecha y hora.
2. **Inicio activo** (`PatientDashboard`): se muestra cuando `patient.status==='active'`
   (lo pone el RPC al completar el turno). Título "Perfil activo y vinculado al
   programa" + resumen: datos personales, médico de cabecera, fecha de próxima consulta,
   y bloque de tipo de afiliación (Bronce/Plata/Oro).
3. **DoctorDashboard**: botón "Marcar como completado" en el turno.
4. **Documentos** (`PatientDocumentos`): quitar "ver texto del documento" (el hash de la
   firma se conserva).
5. **Mi Adhesión** (`MyAdmission`): sección con los tipos de afiliación (precio +
   beneficios placeholder), elegir y guardar.
6. **Mi Perfil** (`Profile`): todos los campos **solo-lectura**; quitar botones
   "Guardar cambios" y "Eliminar cuenta".

## No-objetivos / Anti-objetivos
- No implementar pagos del cambio de plan.
- No tocar los flujos "Con/Sin credencial" ni el alta.
- No permitir que el paciente edite libremente su fila (solo el tier, vía RPC acotado).

## Enfoque (técnico, decidido)
`patients` está `record_locked` tras firmar → la anon key no puede escribir esa fila
(política RESTRICTIVE `patients_block_locked_update`, `USING record_locked=false`). El
`service_role` (admin/desktop) la bypassa → el admin ya impacta. Para que el **médico**
impacte desde la web sin abrir la edición libre, se usan RPC `SECURITY DEFINER` acotados:
- **Completar turno (médico):** RPC `complete_appointment(p_appointment_id)` que valida
  que `auth.uid()` es el `doctor_id` del turno, marca el turno `status='completed'` y
  pone en el paciente `status='active'` + `doctor_id = auth.uid()` (médico de cabecera).
  Impacta de verdad (persistido), visible también para el admin/desktop.
- **Cambio de tier (paciente):** RPC `set_membership_tier(p_tier)` que actualiza solo
  `membership_tier` de `auth.uid()`. Es la única acción self-service del paciente.
- El Inicio activo usa `patient.status==='active'` (ya no se deriva); el médico de
  cabecera se lee del turno completado / `patients.doctor_id`.

Alternativa descartada: relajar la policy RESTRICTIVE para permitir UPDATE del médico a
la fila entera — abriría edición amplia; los RPC acotados son más seguros y suficientes.

## Cómo se construye
### DB (2 RPC, SECURITY DEFINER, GRANT EXECUTE a `authenticated`)
- `complete_appointment(p_appointment_id uuid)`: valida `exists(appointments where
  id=p_appointment_id and doctor_id=auth.uid())`; `UPDATE appointments SET
  status='completed'`; `UPDATE patients SET status='active', doctor_id=auth.uid() WHERE
  id = (patient_id del turno)`. Devuelve void o el patient_id.
- `set_membership_tier(p_tier text)`: valida `p_tier IN ('bronce','plata','oro')`;
  `UPDATE patients SET membership_tier=p_tier WHERE id=auth.uid()`.
- `patients.membership_tier`, `patients.doctor_id`, `appointments.status`/`doctor_id`
  ya existen. No hacen falta columnas nuevas.

### Config nueva
- `src/lib/membershipTiers.js`: array ordenado `[{ key:'bronce'|'plata'|'oro', label,
  price: null /*placeholder*/, benefits: [] /*placeholder*/, color }]` + helper
  `getTier(key)`. Marcados como placeholder para completar después.

### `Home.jsx`
- Gate: sin cambios de fondo — `PatientDashboard` cuando `patient.status==='active'`
  (lo pone el RPC al completar el turno); si no (y no rejected/purged) →
  `PatientStatusScreen`.
- `PatientStatusScreen`: query del próximo turno (pending/confirmed, futuro); si existe,
  tarjeta "Tu turno" con fecha y hora (reemplaza/encabeza el prompt de reservar).
- `PatientDashboard`: encabezado "Perfil activo y vinculado al programa" + bloques:
  (a) **Datos personales** (nombre, DNI, email, teléfono, provincia/ciudad) desde
  `patient`; (b) **Médico de cabecera** (nombre/especialidad del doctor del turno
  completado); (c) **Próxima consulta** (próximo turno futuro, o CTA reservar);
  (d) **Tipo de afiliación** (tier actual desde `membershipTiers`, con link a Mi
  Adhesión).

### `DoctorDashboard.jsx`
- En la tarjeta del turno, botón "Marcar como completado" (pending/confirmed) →
  `supabase.rpc('complete_appointment', { p_appointment_id: appt.id })` + refetch. Esto
  marca el turno completado **y** activa al paciente (impacta de verdad). Opcional:
  toggle para ver turnos pasados y poder marcarlos.

### `MyAdmission.jsx`
- Nueva sección "Tipo de afiliación": una card por tier (label, precio placeholder,
  beneficios placeholder), resalta el actual (`patient.membership_tier`), botón
  "Elegir" → `supabase.rpc('set_membership_tier',{p_tier:key})` → refresca. Aviso de
  "precios y beneficios a confirmar".

### `PatientDocumentos.jsx`
- Quitar el botón/acción "ver texto del documento". Conservar el hash de firma.

### `Profile.jsx`
- Todos los inputs `readOnly`/`disabled`; quitar botones "Guardar cambios" y "Eliminar
  cuenta". Nota "Tu perfil está bloqueado; para cambios contactá a la ONG".

## Qué queda a criterio del builder
- Copy exacto de placeholders de los tiers y de los avisos.
- Detalle visual siguiendo el estilo existente (tema verde/oro).
