import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { FileDown, Loader2, CreditCard } from "lucide-react";
import { generateCredentialPdf, credentialQrText } from "@/lib/credentialPdf";

// Credencial de pertenencia a Gran Espíritu (paciente o médico): QR en pantalla + descarga PDF offline.
export default function CredencialSection({ kind, person }) {
  const [qr, setQr] = useState("");
  const [gen, setGen] = useState(false);
  const text = credentialQrText({ kind, person });

  useEffect(() => {
    QRCode.toDataURL(text, { margin: 1, width: 240 }).then(setQr).catch(() => {});
  }, [text]);

  const download = async () => {
    setGen(true);
    try { await generateCredentialPdf({ kind, person }); }
    catch { /* noop */ }
    finally { setGen(false); }
  };

  return (
    <div className="bg-[#082518] rounded-2xl p-5 text-white">
      <div className="flex items-center gap-2 mb-4">
        <CreditCard className="w-4 h-4 text-amber-300" />
        <p className="text-sm font-semibold text-amber-300">Mi credencial de pertenencia</p>
      </div>
      <div className="flex items-center gap-4">
        {qr && <img src={qr} alt="QR credencial" className="w-24 h-24 rounded-lg bg-white p-1 shrink-0" />}
        <div className="min-w-0 text-sm">
          <p className="font-semibold truncate">
            {kind === "medico" ? `Dr/a. ${person.full_name || ""}` : person.full_name || "—"}
          </p>
          <p className="text-white/50 font-mono text-xs mt-0.5">{person.affiliate_number || "—"}</p>
          <p className="text-white/40 text-xs mt-0.5">Asociación Civil Gran Espíritu</p>
        </div>
      </div>
      <button
        onClick={download}
        disabled={gen}
        className="mt-4 w-full flex items-center justify-center gap-2 h-10 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-900 font-semibold text-sm transition-colors disabled:opacity-60"
      >
        {gen ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
        Descargar credencial (PDF offline)
      </button>
    </div>
  );
}
