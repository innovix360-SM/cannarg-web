# Paciente: turnos → activo, adhesión por tier, perfil bloqueado — Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (native) para implementar tarea por tarea. Steps con checkbox `- [ ]`.

**Goal:** Cerrar el recorrido del paciente: reservar turno → verlo en Inicio → médico lo completa (impacta: paciente `active` + médico de cabecera) → Inicio "activo y vinculado" con resumen; tipos de afiliación elegibles; perfil solo-lectura.

**Architecture:** 2 RPC SECURITY DEFINER (`complete_appointment`, `set_membership_tier`) para que médico y paciente impacten sin abrir la edición libre de la fila bloqueada; resto es UI React sobre páginas existentes. Config nueva de tiers con placeholders.

**Tech Stack:** React+Vite, Tailwind/shadcn, Supabase. Verificación: `npm run build` + lint de archivos tocados (el repo arrastra ~44 lint errors preexistentes, fuera de alcance).

**Spec:** `docs/superpowers/specs/2026-12-31-paciente-turnos-adhesion-perfil-design.md`

## Global Constraints
- No columnas nuevas: `patients.membership_tier`, `patients.doctor_id`, `appointments.status/doctor_id` ya existen.
- No escribir la fila `patients` con anon key (está `record_locked`) salvo vía los RPC SECURITY DEFINER.
- `patient.status` lo sigue gobernando el admin; el RPC solo lo lleva a `active` al completar turno.
- Tiers: valores `bronce|plata|oro`; precios/beneficios = placeholder.

## Review Focus
- **Médico que NO es dueño del turno llama `complete_appointment`:** el RPC no debe completar ni activar (valida `doctor_id=auth.uid()`). (Task 1)
- **`set_membership_tier` con valor inválido:** rechaza, no escribe. (Task 1)
- **Paciente pendiente sin turno:** Inicio muestra el prompt de reservar, no rompe. (Task 3)
- **Paciente con turno reservado futuro:** Inicio pendiente muestra fecha y hora. (Task 3)
- **Perfil:** ningún input editable; sin botones guardar/eliminar. (Task 6)

---

### Task 1: RPC en Supabase
**Files:** Create `supabase/migrations/2026-12-31-rpc-complete-appointment-tier.sql`

- [ ] **Step 1:** Escribir y aplicar (apply_migration) las 2 funciones:
  - `complete_appointment(p_appointment_id uuid) returns uuid` SECURITY DEFINER: `set search_path=public`; si no existe turno con ese id y `doctor_id=auth.uid()` → `raise exception`; `update appointments set status='completed' where id=p_appointment_id`; `update patients set status='active', doctor_id=auth.uid() where id=(select patient_id from appointments where id=p_appointment_id)`; `return` el patient_id.
  - `set_membership_tier(p_tier text) returns void` SECURITY DEFINER: `if p_tier not in ('bronce','plata','oro') then raise exception`; `update patients set membership_tier=p_tier where id=auth.uid()`.
  - `revoke all ... from public; grant execute ... to authenticated;` en ambas.
- [ ] **Step 2:** Verificar con `execute_sql`: ambas funciones existen (pg_proc) y `complete_appointment` con id ajeno lanza excepción (probar en transacción con rollback o con un id inexistente).
- [ ] **Step 3:** Commit.

### Task 2: Config de tiers
**Files:** Create `src/lib/membershipTiers.js`

- [ ] **Step 1:** Exportar `MEMBERSHIP_TIERS = [{key:'bronce',label:'Bronce',price:null,benefits:[],color:'amber'},{key:'plata',...},{key:'oro',...}]` (precios/beneficios placeholder) + `getTier(key)`.
- [ ] **Step 2:** `npx eslint` del archivo OK.
- [ ] **Step 3:** Commit.

### Task 3: Inicio pendiente muestra el turno reservado
**Files:** Modify `src/pages/Home.jsx` (`PatientStatusScreen`)

- [ ] **Step 1:** Query del próximo turno del paciente (`appointments` join `doctors`, `patient_id=patient.id`, `scheduled_at>=now`, `status in (pending,confirmed)`, order asc, limit 1, maybeSingle).
- [ ] **Step 2:** Si hay turno, tarjeta "Tu turno" con médico + fecha/hora + estado, arriba del prompt "¿Todavía no reservaste…?" (ocultar el prompt si ya hay turno). Mantener link "Ver perfil del médico".
- [ ] **Step 3:** `npm run build` OK.
- [ ] **Step 4:** Commit.

### Task 4: Inicio activo — resumen + médico de cabecera + tier
**Files:** Modify `src/pages/Home.jsx` (`PatientDashboard`)

- [ ] **Step 1:** Query del turno completado más reciente (join doctors) para el médico de cabecera. (El próximo turno ya se consulta.)
- [ ] **Step 2:** Encabezado/estado "Perfil activo y vinculado al programa". Bloques: datos personales (nombre, DNI, email, teléfono, provincia/ciudad desde `patient`), médico de cabecera, próxima consulta (o CTA reservar), tipo de afiliación (de `membershipTiers` según `patient.membership_tier`, con link a Mi Adhesión).
- [ ] **Step 3:** `npm run build` OK.
- [ ] **Step 4:** Commit.

### Task 5: DoctorDashboard — marcar completado
**Files:** Modify `src/pages/DoctorDashboard.jsx`

- [ ] **Step 1:** En la tarjeta del turno (pending/confirmed), botón "Marcar como completado" → `supabase.rpc('complete_appointment',{p_appointment_id:appt.id})`; on success refetch (`queryClient.invalidateQueries` o el refetch existente). Guard doble-click + manejo de error (alert).
- [ ] **Step 2:** `npm run build` OK.
- [ ] **Step 3:** Commit.

### Task 6: Mi Adhesión — selector de tier
**Files:** Modify `src/pages/MyAdmission.jsx`

- [ ] **Step 1:** Cargar `patient` (ya lo hace) + `membership_tier`. Sección "Tipo de afiliación": una card por tier (label, precio placeholder "a confirmar", beneficios placeholder), resalta el actual; botón "Elegir" → `supabase.rpc('set_membership_tier',{p_tier:key})` → refrescar patient. Aviso "precios y beneficios a confirmar".
- [ ] **Step 2:** `npm run build` OK.
- [ ] **Step 3:** Commit.

### Task 7: Documentos — quitar "ver texto"
**Files:** Modify `src/pages/PatientDocumentos.jsx`

- [ ] **Step 1:** Quitar el botón/acción "ver texto del documento" y el modal/preview de texto asociado. Conservar el hash de firma.
- [ ] **Step 2:** `npm run build` OK.
- [ ] **Step 3:** Commit.

### Task 8: Mi Perfil — solo lectura
**Files:** Modify `src/pages/Profile.jsx`

- [ ] **Step 1:** Todos los inputs `readOnly`/`disabled`; quitar botones "Guardar cambios" y "Eliminar cuenta". Nota "Perfil bloqueado; para cambios contactá a la ONG". No romper la visualización de contratos/estado.
- [ ] **Step 2:** `npm run build` OK.
- [ ] **Step 3:** Commit.

## Verificación final
- [ ] `npm run build` limpio; archivos tocados sin lint nuevo.
- [ ] Smoke manual con el médico demo + un paciente: reservar turno → verlo en Inicio → médico completa → Inicio activo con resumen → cambiar tier en Mi Adhesión → Perfil bloqueado → Documentos sin "ver texto".
