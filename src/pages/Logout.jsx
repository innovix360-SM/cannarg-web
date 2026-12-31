import React from "react";

export default function Logout() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#082518] px-4 text-center">
      <div className="max-w-sm space-y-6">
        <img src="/logo-gran-espiritu.png" alt="Gran Espíritu" className="w-24 h-auto mx-auto" />
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-amber-300">¡Gracias por ser parte de Gran Espíritu!</h1>
          <p className="text-white/60 text-sm leading-relaxed">
            Cerraste tu sesión correctamente. Te esperamos pronto para seguir acompañándote en tu tratamiento.
          </p>
        </div>
        <a
          href="/"
          className="inline-flex items-center justify-center h-11 px-6 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-900 font-semibold text-sm transition-colors"
        >
          Volver al inicio
        </a>
      </div>
    </div>
  );
}
