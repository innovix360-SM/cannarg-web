# Alta "Sin programa" por ubicación — Diseño

Fecha: 2026-12-30
Repo: cannarg-web

## Intención y por qué

Hoy "Sin programa" manda al paciente a un formulario genérico (`?programa=libre`).
Queremos que un paciente **que todavía no está inscripto** pueda **iniciar el trámite**
desde la web, eligiendo primero su **ubicación**:

- **Mendoza → alta REPRO-MENDOZA** (programa provincial, plataforma *Mendoza por Mí*).
- **Resto del país → alta REPROCANN** (programa nacional, plataforma *Mi Argentina*).

Como el trámite oficial es engorroso, cada alta incluye **instructivos paso a paso**
(cómo crear el usuario de la plataforma y cómo obtener el **código de vinculación**).
El paciente **obtiene el código en la plataforma oficial y lo ingresa** en nuestro
formulario. Más adelante, un médico usará ese código para asociar al paciente con la
ONG (Gran Espíritu).

## Objetivos

- "Sin programa" abre un **paso de ubicación** (Mendoza / Resto del país).
- Dos variantes de alta (`alta_reprocann`, `alta_mendocann`) con los **mismos datos**.
- **Sin** campo "Id de trámite" y **sin** subida de credencial (todavía no la tienen).
- Campo nuevo **"código de vinculación"** que ingresa el paciente.
- **Instructivos** por variante, con **placeholders** (texto de pasos + huecos para
  imágenes/video) que el usuario completa después.
- Domicilios con el criterio ya aplicado: "Domicilio declarado en REPROCANN /
  REPRO-MENDOZA" + domicilio de cultivo fijo "SEDE N°1 GRAN ESPIRITU AC".

## No-objetivos

- Consumo del código **del lado del médico** (asociación paciente↔ONG): queda para la
  etapa de arquitectura.
- Contenido real de los instructivos (ahora placeholders).
- No se tocan los flujos existentes "**Con** REPROCANN" / "**Con** REPRO-MENDOZA"
  (para quien ya tiene credencial).

## Anti-objetivos

- Exponer la dirección real del cultivo.

## Enfoque (elegido: A)

**A — Paso de ubicación + variantes de "alta".** "Sin programa" lleva a un paso nuevo
que pregunta la ubicación; según la respuesta el formulario entra en **modo alta**
(mismos campos compartidos, pero en vez de credencial/Id de trámite muestra el
instructivo correspondiente + el campo de código). Dos variantes internas
(`alta_reprocann` / `alta_mendocann`). Un solo lugar decide la ubicación y sirve para
los dos puntos de entrada; no ensucia el flujo del que ya tiene credencial.

**B (descartada)** — Reusar los programas actuales con un flag "todavía no inscripto".
Mete condicionales en la pantalla que hoy usa quien ya tiene credencial y mezcla dos
propósitos en una misma vista.

## Cómo se construye (decidido)

### Ruteo / entrada
- Landing (`Home.jsx`): el botón **"Sin programa"** pasa de `?programa=libre` a
  **`?programa=alta`**.
- `Onboarding.jsx`: si `programa === "alta"`, el step inicial es nuevo: **`"ubicacion"`**.
- Step `"ubicacion"`: dos tarjetas (Mendoza / Resto del país). Al elegir, navega a
  `?programa=alta_mendocann` o `?programa=alta_reprocann` → step `"patient"` en modo alta.
- **Mi call:** el botón "Soy Paciente / Crear cuenta" del step `"choose"` (entrada por
  Login) también apunta al step `"ubicacion"`, para que todo paciente nuevo sin
  credencial elija ubicación. Esto **reemplaza** el formulario `libre` plano (deja de
  ser alcanzable). Si querés conservar un "sin trámite", lo reponemos.

### Formulario en modo alta (`step "patient"`)
- Flags: `isAltaReprocann = programa === "alta_reprocann"`,
  `isAltaMendocann = programa === "alta_mendocann"`, `isAlta = isAltaReprocann || isAltaMendocann`.
- `patientForm.programa` se normaliza a `'reprocann'` / `'mendocann'` (para que la
  pantalla de éxito y la base no cambien de contrato).
- **Provincia:** en `alta_mendocann` fija en Mendoza (como el mendocann actual); en
  `alta_reprocann` seleccionable.
- **No se renderiza** "Id de trámite" ni la subida de credencial (frente/dorso). Solo
  DNI frente/dorso.
- **Instructivo** (componente nuevo `AltaInstructivo`): según variante muestra
  plataforma *Mi Argentina* o *Mendoza por Mí*. Contiene dos sub-instructivos con
  placeholders: (1) crear usuario en la plataforma, (2) obtener el código de vinculación
  al cargarse como autocultivador. Cada paso: texto + hueco para imagen; un hueco para
  video arriba.
- **Campo "Código de vinculación":** input de texto, debajo del instructivo, con ayuda
  que nombra la plataforma. **Obligatorio** para crear la cuenta en modo alta (se suma a
  `full_name` y `dni_number` en la validación del botón). Se guarda en
  `patientForm.codigo_vinculacion`.
- Domicilios: ya resueltos globalmente (labels condicionales + "SEDE N°1 GRAN ESPIRITU AC").
- Condición médica: dropdown no obligatorio (ya hecho).
- Contratos (formulario, cesión, consentimiento) y creación de cuenta: igual que hoy.

### Base de datos
- `patients`: agregar columna **`codigo_vinculacion TEXT`** (migración + aplicar al
  proyecto Supabase, como venimos haciendo).

## Qué queda a criterio del builder
- Copy exacto de los pasos placeholder de cada instructivo (texto razonable).
- Detalle visual (íconos, colores por variante) siguiendo el estilo existente.
