# Música de fondo — Gran Espíritu (cannarg-web)

**Fecha:** 2026-12-31
**Estado:** aprobado (conversación)

## Intención y por qué
Dar al sitio `granespiritu.com` una atmósfera espiritual/tribal (inspirada en "Great Spirit")
mediante música de fondo que acompañe al visitante mientras navega. Refuerza la identidad de
la plataforma sin depender de contenido con copyright.

## Objetivos
- Música ambiente sonando de forma continua en todo el sitio, sin cortarse al cambiar de página.
- Arranca en silencio y se activa sola al primer clic del visitante (respeta la política de
  autoplay de los navegadores, que bloquean audio sin interacción).
- Recuerda la elección del usuario: si apaga la música, queda apagada en próximas visitas.
- Control visible y discreto para pausar/reactivar en cualquier momento.
- Cero riesgo de copyright: 3 tracks royalty-free (Pixabay).

## No-objetivos
- No es un reproductor visible con lista, carátulas ni barra de progreso.
- No autoplay con sonido (imposible por diseño de los navegadores).
- No reproductor por página ni música distinta por sección.

## Anti-objetivos (qué sería un fracaso)
- Que la música tape o interfiera con el trabajo clínico (volumen alto / intrusivo).
- Que vuelva a sonar sola después de que el usuario la apagó.
- Que se reinicie o pise a sí misma al navegar entre rutas.

## Restricciones
- Navegadores bloquean audio con sonido sin gesto del usuario → se necesita un primer clic.
- Auto-deploy a producción al hacer push a `master` → trabajar en rama `feat/background-music`.
- Stack: React + Vite + React Router (`BrowserRouter`), shadcn/radix, framer-motion disponible.

## Enfoques considerados
1. **API `Audio` nativa + componente global** (ELEGIDO): componente `BackgroundMusic` montado en
   `App.jsx` por fuera de `<Routes>`, un objeto `Audio` del navegador, estado local + `localStorage`,
   botón flotante. Cero dependencias nuevas, liviano.
2. `react-h5-audio-player`: descartado, trae un reproductor visible que no se quiere.
3. `Howler.js`: descartado, agrega una dependencia para algo que el navegador ya hace nativo.

## Decisiones de implementación
- **Montaje:** componente `BackgroundMusic` en `App.jsx`, hermano del `<Toaster/>`, por fuera del
  `<Router>`/`<Routes>` → persiste entre navegaciones.
- **Tracks:** `public/music/01-shiva-invocation.mp3`, `02-tribal-ritual.mp3`, `03-shaman-chant.mp3`.
- **Reproducción:** secuencial en loop infinito (01 → 02 → 03 → 01…). Carga solo el track actual
  (`preload="none"` hasta reproducir), no los tres de golpe.
- **Volumen:** fijo bajo, ~0.25 (ambiente).
- **Arranque:** al cargar, si el usuario NO lo apagó antes, se engancha un listener de un solo uso
  al primer clic/tap del documento que inicia la reproducción. Si lo apagó antes, no arranca.
- **Control:** botón flotante fijo abajo a la derecha (ícono altavoz 🔊 / silenciado), acento verde
  (emerald) acorde a la identidad. Alterna sonar/pausar.
- **Persistencia:** `localStorage` guarda si el usuario silenció (`ge_music_muted`). Default primera
  visita = no silenciado (arranca al primer clic).

## Lo que queda al builder
- Estilo fino del botón (tamaño, sombra, animación de entrada con framer-motion).
- Accesibilidad básica (aria-label en el botón).
