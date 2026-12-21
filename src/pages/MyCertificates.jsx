import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { entities } from "@/api/entities";
import { useAuth } from "@/lib/AuthContext";
import { Loader2, ShieldCheck, Download, FileBadge2, ExternalLink } from "lucide-react";
import { truncateHash } from "@/lib/reprocannCrypto";

export default function MyCertificates() {
  const [user, setUser] = useState(null);
  const [patient, setPatient] = useState(null);

  useEffect(() => {
    base44.auth.me().then(async (u) => {
      setUser(u);
      const patients = await entities.Patient.filter({ email: u.email });
      if (patients[0]) setPatient(patients[0]);
    }).catch(() => {});
  }, []);

  const { data: certs = [], isLoading } = useQuery({
    queryKey: ["reprocannCertificates", patient?.id],
    queryFn: () => patient ? entities.ReprocannCertificate.filter({ patient_id: patient.id }, "-issued_at") : [],
    enabled: !!patient,
  });

  if (!user) {
    return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-stone-400" /></div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Mis certificados</h1>
        <p className="text-stone-500 text-sm mt-1">Documentos firmados digitalmente y anclados en blockchain</p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-stone-400" /></div>
      ) : certs.length === 0 ? (
        <div className="text-center py-16">
          <FileBadge2 className="w-12 h-12 text-stone-300 mx-auto mb-3" />
          <p className="text-stone-500 font-medium">Aún no tenés certificados emitidos</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {certs.map((c) => (
            <div key={c.id} className="bg-white rounded-2xl border border-stone-100 p-5 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-emerald-100 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5 text-emerald-600" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-stone-900 truncate">{c.doctor_name}</p>
                  <p className="text-xs text-stone-400">
                    {c.issued_at ? new Date(c.issued_at).toLocaleString("es-AR", { dateStyle: "medium", timeStyle: "short" }) : "—"}
                  </p>
                </div>
              </div>

              <div className="bg-stone-50 rounded-xl p-3 space-y-1">
                <p className="text-[10px] uppercase tracking-wider text-stone-400">Hash del documento</p>
                <p className="font-mono text-xs text-stone-700 break-all">{truncateHash(c.document_hash, 16, 16)}</p>
              </div>

              {c.solana_tx_id && (
                <a
                  href={`https://solscan.io/tx/${c.solana_tx_id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-xs text-blue-600 hover:underline"
                >
                  <ExternalLink className="w-3 h-3" /> Ver en Solana: {truncateHash(c.solana_tx_id, 8, 6)}
                </a>
              )}

              <div className="flex gap-2 pt-1">
                <a
                  href={`/VerifyCertificate?id=${c.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 flex items-center justify-center gap-1.5 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium"
                >
                  <ShieldCheck className="w-4 h-4" /> Verificar
                </a>
                <a
                  href={c.certificate_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 flex items-center justify-center gap-1.5 h-10 rounded-xl border-2 border-emerald-500 text-emerald-700 text-sm font-medium hover:bg-emerald-50"
                >
                  <Download className="w-4 h-4" /> Descargar
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}