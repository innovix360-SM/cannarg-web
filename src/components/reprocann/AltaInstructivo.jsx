import React from "react";
import { UserPlus, KeyRound, PlayCircle, ImageIcon } from "lucide-react";

// Instructivo paso a paso para dar de alta un trámite nuevo.
// platform: "mi_argentina" (REPROCANN · nacional) | "mendoza_por_mi" (REPRO-MENDOZA · provincial)
// Contenido PLACEHOLDER — el material real (video + capturas) se pega después.

const CONFIG = {
  mi_argentina: {
    name: "Mi Argentina",
    accent: "amber",
    programa: "REPROCANN",
    crearUsuario: [
      "Entrá a mi.argentina.gob.ar y tocá «Crear cuenta».",
      "Ingresá tu CUIL y validá tu identidad con los datos de tu DNI.",
      "Creá tu contraseña y confirmá tu correo electrónico.",
    ],
    obtenerCodigo: [
      "Dentro de Mi Argentina, ingresá al trámite REPROCANN.",
      "Cargá tu información como paciente con autocultivo.",
      "Copiá el código de vinculación que te muestra la plataforma.",
    ],
  },
  mendoza_por_mi: {
    name: "Mendoza por Mí",
    accent: "violet",
    programa: "REPRO-MENDOZA",
    crearUsuario: [
      "Entrá a la plataforma «Mendoza por Mí» y tocá «Registrarme».",
      "Validá tu identidad con los datos de tu DNI.",
      "Creá tu contraseña y confirmá tu correo electrónico.",
    ],
    obtenerCodigo: [
      "Ingresá al trámite REPRO-MENDOZA (Res. 151/2026).",
      "Cargá tu información como paciente con autocultivo.",
      "Copiá el código de vinculación que te da la plataforma.",
    ],
  },
};

const ACCENT = {
  amber: { text: "text-amber-700", chip: "bg-amber-100 text-amber-700", ring: "border-amber-200" },
  violet: { text: "text-violet-700", chip: "bg-violet-100 text-violet-700", ring: "border-violet-200" },
};

function ImagePlaceholder() {
  return (
    <div className="mt-2 flex flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-stone-300 bg-stone-50 py-6 text-stone-400">
      <ImageIcon className="w-5 h-5" />
      <span className="text-[11px]">Imagen próximamente</span>
    </div>
  );
}

function Steps({ steps, accent }) {
  const a = ACCENT[accent];
  return (
    <ol className="space-y-4">
      {steps.map((text, i) => (
        <li key={i} className="flex gap-3">
          <span className={`shrink-0 w-6 h-6 rounded-full grid place-items-center text-xs font-bold ${a.chip}`}>
            {i + 1}
          </span>
          <div className="flex-1">
            <p className="text-sm text-stone-700 leading-snug">{text}</p>
            <ImagePlaceholder />
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function AltaInstructivo({ platform }) {
  const cfg = CONFIG[platform] || CONFIG.mi_argentina;
  const a = ACCENT[cfg.accent];

  return (
    <div className="space-y-5 rounded-2xl border border-stone-200/60 bg-stone-50/60 p-5">
      <div>
        <p className={`text-sm font-semibold ${a.text}`}>
          ¿Cómo obtener tu código de vinculación?
        </p>
        <p className="text-xs text-stone-500 mt-0.5">
          Seguí estos pasos en <strong>{cfg.name}</strong> para iniciar tu trámite de {cfg.programa} y conseguir el código.
        </p>
      </div>

      {/* Video placeholder */}
      <div className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-stone-300 bg-white aspect-video text-stone-400">
        <PlayCircle className="w-8 h-8" />
        <span className="text-xs">Video tutorial próximamente</span>
      </div>

      {/* Paso 1: crear usuario */}
      <div className="rounded-xl bg-white border border-stone-200/60 p-4 space-y-3">
        <div className="flex items-center gap-2">
          <UserPlus className={`w-4 h-4 ${a.text}`} />
          <p className="text-sm font-semibold text-stone-800">1 · Creá tu usuario en {cfg.name}</p>
        </div>
        <Steps steps={cfg.crearUsuario} accent={cfg.accent} />
      </div>

      {/* Paso 2: obtener código */}
      <div className="rounded-xl bg-white border border-stone-200/60 p-4 space-y-3">
        <div className="flex items-center gap-2">
          <KeyRound className={`w-4 h-4 ${a.text}`} />
          <p className="text-sm font-semibold text-stone-800">2 · Obtené tu código de vinculación</p>
        </div>
        <Steps steps={cfg.obtenerCodigo} accent={cfg.accent} />
      </div>
    </div>
  );
}
