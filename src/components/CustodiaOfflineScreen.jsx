import React from "react";
import { ShieldCheck } from "lucide-react";

// Pantalla que ve un paciente/médico cuyo expediente fue borrado del servidor
// (Etapa 3) y ahora vive solo en la custodia local de Gran Espíritu.
export default function CustodiaOfflineScreen({ name }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#082518] p-6">
      <div className="max-w-md w-full text-center space-y-5">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-500/15 flex items-center justify-center">
          <ShieldCheck className="w-8 h-8 text-amber-300" />
        </div>
        <h1 className="text-2xl font-bold text-white">
          Tu expediente está resguardado
        </h1>
        <p className="text-emerald-100/70 leading-relaxed">
          {name ? `${name}, tus` : "Tus"} datos y documentos fueron trasladados a la
          custodia segura de <strong className="text-amber-300">Gran Espíritu</strong> y
          ya no se almacenan en la nube. Esto protege tu información personal.
        </p>
        <p className="text-emerald-100/50 text-sm">
          Si necesitás actualizar o consultar tu expediente, comunicate con la ONG.
        </p>
      </div>
    </div>
  );
}
