# Buzón interno — Plan

> REQUIRED SUB-SKILL: superpowers:executing-plans (native).

**Spec:** `docs/superpowers/specs/2026-12-31-buzon-interno-design.md`

## Review Focus
- Usuario sin conversaciones → lista vacía, no rompe. (T3)
- Enviar mensaje vacío → botón deshabilitado. (T3)
- Paciente elige médico y escribe → crea conversación; el médico la ve. (T3)
- RLS: un tercero no ve conversaciones ajenas (sender/recipient = auth.uid()). (T1)

### Task 1: DB + seed mesa
- [ ] Migración: `support_desk`, `inbox_messages` + RLS (select/update sender|recipient=auth.uid(); insert check sender=auth.uid()); habilitar Realtime (`alter publication supabase_realtime add table inbox_messages`). Aplicar + verificar.
- [ ] Seed cuenta mesa `mesa@granespiritu.test` (auth.users+identities, role 'mesa_ayuda') + fila `support_desk`. Verificar.
- [ ] Commit.

### Task 2: helpers de rol/participantes
- [ ] `src/lib/inbox.js`: `conversationId(a,b)`, `getMyInboxIdentity()` (detecta paciente/medico/mesa → {id, role, name}), `getSupportDesk()`.
- [ ] `resolveProfileRoute`: mesa (support_desk) → `/Buzon`.
- [ ] Commit.

### Task 3: página Buzon + nav
- [ ] `src/pages/Buzon.jsx`: lista de conversaciones (group by conversation_id) + ventana chat (mensajes, enviar, marcar leído, Realtime) + "Nueva conversación" (paciente→médicos/mesa; médico→sus pacientes/mesa; mesa→médicos). Registrar en pages.config (ruta `/Buzon`).
- [ ] Layout: ítem "Mensajes" (paciente+médico) → `Buzon`; nav mínima si mesa.
- [ ] `npm run build` OK. Commit.
