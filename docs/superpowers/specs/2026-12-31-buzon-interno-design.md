# Buzón interno (paciente · médico · mesa de ayuda) — Diseño

Fecha: 2026-12-31
Repo: cannarg-web

## Intención
Mensajería interna entre pacientes, médicos y la mesa de ayuda de la ONG. Perfil nuevo
de mesa de ayuda (casilla compartida, opera desde la web).

## Decisiones del usuario
- Mesa de ayuda = **casilla compartida** (un solo perfil), trabaja desde la **web**.
- Paciente puede escribirle a **cualquier médico** + mesa de ayuda.
- **Dispensario queda como está** (su chat existente no se toca).
- La mesa la **seedeo yo** (usuario/contraseña).

## Enfoque técnico
El chat actual (`messages` + `Chat.jsx`) usa `sender_id = email` y está cableado a
paciente↔dispensario → **se deja intacto** (chat de dispensario desde DispensaryDetail).
El buzón se construye nuevo, con modelo genérico **uid-based** y RLS por participante.

### DB
- `support_desk(id uuid pk, name text)`: fila(s) con el/los auth id de la casilla mesa de
  ayuda. RLS: SELECT para `authenticated` (todos saben a quién escribirle). Seed: 1 cuenta.
- `inbox_messages(id uuid pk, conversation_id text, sender_id uuid, sender_role text,
  sender_name text, recipient_id uuid, recipient_role text, recipient_name text,
  content text, is_read bool default false, created_at timestamptz default now())`.
  Roles: `paciente|medico|mesa_ayuda`. `conversation_id` = `[sender_id,recipient_id].sort().join('__')` (determinista, compartido por ambas partes).
  - RLS: SELECT/UPDATE `sender_id=auth.uid() OR recipient_id=auth.uid()`; INSERT check
    `sender_id=auth.uid()` (no se puede impersonar; el "quién a quién" es regla de UI).
  - Realtime: `postgres_changes` INSERT filtrado por `conversation_id`.

### Detección de rol (quién soy)
- paciente: fila en `patients` (id=auth.uid()); médico: `doctors`; mesa: `support_desk`.
- `resolveProfileRoute`: si es mesa → `/Buzon`.
- Layout: si es mesa → nav mínima (solo Buzón + logout).

### UI — `Buzon.jsx` (ruta `/Buzon`)
- Lista de conversaciones (agrupadas por `conversation_id`): otra parte + último mensaje +
  no leídos. Ventana de chat con envío + marcar leído + Realtime.
- **Nueva conversación**:
  - Paciente: elegir un médico (verificados) o "Mesa de ayuda".
  - Médico: elegir uno de sus pacientes (`doctor_id=él`) o "Mesa de ayuda".
  - Mesa: responde a todas sus conversaciones; puede iniciar con un médico (listado).
    (El contacto con pacientes lo inicia el paciente — cubre el flujo principal.)
- Nav: el ítem **"Mensajes"** (paciente + médico) pasa a apuntar al **Buzón**. El chat de
  dispensario sigue accesible desde DispensaryDetail (sin cambios).

### Mesa de ayuda (seed)
- Auth user `mesa@granespiritu.test` (+ identity) con `role='mesa_ayuda'` en metadata +
  fila en `support_desk`. Credenciales entregadas al usuario (como el médico demo).

## No-objetivos
- No migrar el chat de dispensario al modelo nuevo (queda como está).
- Mesa iniciando con pacientes arbitrarios (RLS de visibilidad) — v2.

## Qué queda a criterio del builder
- Estética (reusa patrón visual del chat actual) y copy.
