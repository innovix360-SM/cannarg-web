# Alta "Sin programa" por ubicación — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que un paciente sin inscripción inicie el trámite desde la web eligiendo ubicación (Mendoza → REPRO-MENDOZA, resto → REPROCANN), con instructivos placeholder y un código de vinculación obligatorio.

**Architecture:** Enfoque A del diseño — paso de ubicación nuevo en `Onboarding.jsx` y dos variantes de programa (`alta_reprocann`/`alta_mendocann`) que ponen el formulario de paciente en "modo alta" (sin credencial/Id de trámite; con instructivo + campo de código). Un componente nuevo `AltaInstructivo` renderiza los pasos placeholder por plataforma.

**Tech Stack:** React + Vite, Tailwind/shadcn, Supabase. Verificación por `npm run lint` + `npm run build` (no hay harness de tests de componentes).

**Spec:** `docs/superpowers/specs/2026-12-30-alta-sin-programa-design.md`

## Global Constraints

- Domicilio de cultivo siempre muestra el texto exacto `SEDE N°1 GRAN ESPIRITU AC` y nunca la dirección real.
- No se tocan los flujos "Con REPROCANN" / "Con REPRO-MENDOZA" existentes (paciente que ya tiene credencial).
- Consumo del código por el médico queda fuera de alcance.
- `patientForm.programa` persistido debe ser `'reprocann'` o `'mendocann'` (no `alta_*`), para no romper pantalla de éxito ni contratos.
- Código de vinculación obligatorio para crear la cuenta en modo alta.

## Review Focus

- **Paciente llega a `/Onboarding?programa=alta` directo (sin elegir ubicación):** debe ver el paso de ubicación, no un form roto. (Task 3)
- **Intenta crear la cuenta sin código de vinculación en modo alta:** el botón queda deshabilitado / muestra error, no crea la cuenta. (Task 4)
- **Provincia en alta_mendocann:** queda fija en Mendoza, no editable. (Task 4)
- **Modo alta no pide credencial ni Id de trámite:** esos campos no se renderizan. (Task 4)
- **`programa` guardado en DB:** es `reprocann`/`mendocann`, no `alta_*`. (Task 4)

---

### Task 1: Migración `codigo_vinculacion`

**Files:**
- Create: `supabase/migrations/2026-12-30-codigo-vinculacion.sql`

- [ ] **Step 1:** Escribir la migración:
  ```sql
  ALTER TABLE patients ADD COLUMN IF NOT EXISTS codigo_vinculacion TEXT;
  ```
- [ ] **Step 2:** Aplicarla al proyecto Supabase `cwewpvlhhgujmbazacqm` (apply_migration).
- [ ] **Step 3:** Verificar que la columna existe (`information_schema.columns`).

---

### Task 2: Componente `AltaInstructivo`

**Files:**
- Create: `src/components/reprocann/AltaInstructivo.jsx`

**Interfaces:**
- Produces: `export default function AltaInstructivo({ platform })` donde `platform` ∈ `"mi_argentina" | "mendoza_por_mi"`.

- [ ] **Step 1:** Implementar el componente. Config por plataforma: nombre visible (`Mi Argentina` / `Mendoza por Mí`) y dos secciones de pasos placeholder — (1) "Crear tu usuario", (2) "Obtener tu código de vinculación". Cada paso: número + texto placeholder + hueco de imagen (`div` con borde punteado y leyenda "Imagen próximamente"). Un hueco de video arriba (aspect-video, misma estética). Seguir el estilo de tarjetas existente (bg-white, rounded-2xl, borders stone).
- [ ] **Step 2:** `npm run lint` → sin errores nuevos en el archivo.

---

### Task 3: Paso de ubicación + ruteo en `Onboarding.jsx`

**Files:**
- Modify: `src/pages/Onboarding.jsx`

**Interfaces:**
- Consumes: `programa` de `useSearchParams()`.
- Produces: step `"ubicacion"`; variantes `programa === "alta" | "alta_reprocann" | "alta_mendocann"`.

- [ ] **Step 1:** Init de step: si `programa === "alta"` → `"ubicacion"`; si `programa` truthy → `"patient"`; si no → `"choose"`.
- [ ] **Step 2:** Agregar bloque `if (step === "ubicacion")` con dos tarjetas (Mendoza / Resto del país) + botón volver. Al elegir: `navigate("/Onboarding?programa=alta_mendocann")` o `?programa=alta_reprocann` y `setStep("patient")`.
- [ ] **Step 3:** En el step `"choose"`, el botón "Soy Paciente" pasa de `setStep("patient")` a `setStep("ubicacion")`.
- [ ] **Step 4:** `npm run build` → compila.

---

### Task 4: Modo alta en el formulario de paciente

**Files:**
- Modify: `src/pages/Onboarding.jsx`

**Interfaces:**
- Consumes: `AltaInstructivo` (Task 2), variantes de programa (Task 3), columna `codigo_vinculacion` (Task 1).

- [ ] **Step 1:** Agregar `codigo_vinculacion: ""` al estado `patientForm`. Definir flags `isAltaReprocann`, `isAltaMendocann`, `isAlta`. Normalizar: `patientForm.programa` se setea a `'reprocann'`/`'mendocann'` según la variante alta (en el init del estado o al entrar).
- [ ] **Step 2:** Provincia: tratar `isAltaMendocann` igual que `isMendocann` (fija Mendoza, disabled). Para el resto de labels de programa (domicilio declarado, etc.), que `isAltaReprocann` siga la rama REPROCANN y `isAltaMendocann` la rama REPRO-MENDOZA.
- [ ] **Step 3:** En modo alta: **no** renderizar el campo "Id de trámite"/credencial number, ni las subidas de credencial (solo DNI frente/dorso). En su lugar renderizar `<AltaInstructivo platform={isAltaMendocann ? "mendoza_por_mi" : "mi_argentina"} />` y un input obligatorio "Código de vinculación" ligado a `patientForm.codigo_vinculacion`.
- [ ] **Step 4:** Validación del botón: en modo alta, deshabilitar si falta `codigo_vinculacion` (además de `full_name` y `dni_number`).
- [ ] **Step 5:** `npm run lint` + `npm run build` → sin errores.

---

### Task 5: Landing "Sin programa" → alta

**Files:**
- Modify: `src/pages/Home.jsx`

- [ ] **Step 1:** El botón "Sin programa" pasa de `?programa=libre` a `?programa=alta`.
- [ ] **Step 2:** `npm run build` → compila.
- [ ] **Step 3:** Commit de toda la feature.

---

## Verificación final

- [ ] `npm run lint` limpio y `npm run build` ok.
- [ ] Smoke manual (`npm run dev`): landing → "Soy Paciente" → "Sin programa" → ubicación → Mendoza muestra instructivo *Mendoza por Mí* y provincia fija; Resto muestra *Mi Argentina* y provincia libre; el botón no habilita sin código; no aparecen credencial ni Id de trámite.
