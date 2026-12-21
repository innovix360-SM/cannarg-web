import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { entities } from "@/api/entities";
import { useAuth } from "@/lib/AuthContext";
import { Loader2, ShieldCheck, ShieldX, ExternalLink, FileBadge2, User, Stethoscope } from "lucide-react";
import { truncateHash } from "@/lib/reprocannCrypto";

export default function VerifyCertificate() {
  const [params] = useSearchParams();
  const certId = params.get("id");
  const [loading, setLoading] = useState(true);
  const [cert, setCert] = useState(null);
  const [found, setFound] = useState(false);

  useEffect(() => {
    if (!certId) {
      setLoading(false);
      return;
    }
    entities.ReprocannCertificate.get(certId)
      .then((c) => {
        if (c) {
          setCert(c);
          setFound(true);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [certId]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50">
        <Loader2 className="w-6 h-6 animate-spin text-stone-400" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50 py-10 px-4">
      <div className="max-w-xl mx-auto">
        <div className="text-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-green-600 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/20">
            <ShieldCheck className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-stone-900 mt-3">Verificación de certificado</h1>
          <p className="text-stone-500 text-sm mt-1">CannArgentina · REPROCANN</p>
        </div>

        {!found ? (
          <div className="bg-white rounded-2xl border border-stone-100 p-8 text-center">
            <ShieldX className="w-12 h-12 text-red-400 mx-auto mb-3" />
            <p className="text-lg font-semibold text-stone-900">✗ Certificado no encontrado o inválido</p>
            <p className="text-sm text-stone-500 mt-1">El ID no corresponde a un certificado emitido.</p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-stone-100 overflow-hidden">
            <div className="bg-emerald-50 border-b border-emerald-100 p-5 text-center">
              <div className="w-12 h-12 rounded-full bg-emerald-500 flex items-center justify-center mx-auto mb-2">
                <ShieldCheck className="w-6 h-6 text-white" />
              </div>
              <p className="text-lg font-bold text-emerald-700">✓ Certificado auténtico</p>
              <p className="text-xs text-emerald-600">Firmado digitalmente y anclado en Solana</p>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex items-center gap-3 pb-4 border-b border-stone-100">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center">
                  <Stethoscope className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-stone-400">Médico</p>
                  <p className="font-semibold text-stone-900">{cert.doctor_name}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 pb-4 border-b border-stone-100">
                <div className="w-10 h-10 rounded-xl bg-stone-100 flex items-center justify-center">
                  <User className="w-5 h-5 text-stone-600" />
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-stone-400">Paciente</p>
                  <p className="font-semibold text-stone-900">{maskName(cert.patient_name)}</p>
                </div>
              </div>

              <div>
                <p className="text-[10px] uppercase tracking-wider text-stone-400">Fecha de emisión</p>
                <p className="text-sm font-medium text-stone-700">
                  {cert.issued_at ? new Date(cert.issued_at).toLocaleString("es-AR", { dateStyle: "long", timeStyle: "short" }) : "—"}
                </p>
              </div>

              <div>
                <p className="text-[10px] uppercase tracking-wider text-stone-400">Hash del documento</p>
                <p className="font-mono text-xs text-stone-700 break-all bg-stone-50 p-2 rounded-lg">{cert.document_hash}</p>
              </div>

              {cert.solana_tx_id && (
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-stone-400">Transacción en Solana</p>
                  <a
                    href={`https://solscan.io/tx/${cert.solana_tx_id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:underline mt-1"
                  >
                    <ExternalLink className="w-4 h-4" />
                    {truncateHash(cert.solana_tx_id, 12, 8)}
                  </a>
                </div>
              )}

              <a
                href={`https://solscan.io/tx/${cert.solana_tx_id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-sm flex items-center justify-center gap-2"
              >
                <ExternalLink className="w-4 h-4" /> Verificar en Solana
              </a>

              {cert.certificate_url && (
                <a
                  href={cert.certificate_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-11 rounded-xl border-2 border-stone-200 text-stone-700 font-medium text-sm flex items-center justify-center gap-2 hover:bg-stone-50"
                >
                  <FileBadge2 className="w-4 h-4" /> Descargar certificado
                </a>
              )}
            </div>
          </div>
        )}

        <p className="text-center text-xs text-stone-400 mt-6">
          CannArgentina · Plataforma de cannabis medicinal
        </p>
      </div>
    </div>
  );
}

function maskName(name) {
  if (!name) return "—";
  const parts = name.trim().split(" ");
  if (parts.length === 1) return parts[0][0] + "•".repeat(3);
  return `${parts[0]} ${parts[parts.length - 1][0]}•••`;
}