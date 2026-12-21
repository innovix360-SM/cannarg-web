import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { entities } from "@/api/entities";
import { useAuth } from "@/lib/AuthContext";
import { Loader2, FileText, Download, QrCode, ChevronRight } from "lucide-react";
import RequestStatusBadge from "@/components/reprocann/RequestStatusBadge";
import { useToast } from "@/components/ui/use-toast";

export default function MyRequests() {
  const { toast } = useToast();
  const [user, setUser] = useState(null);
  const [patient, setPatient] = useState(null);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    base44.auth.me().then(async (u) => {
      setUser(u);
      const patients = await entities.Patient.filter({ email: u.email });
      if (patients[0]) setPatient(patients[0]);
    }).catch(() => {});
  }, []);

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ["reprocannRequests", patient?.id],
    queryFn: () => patient ? entities.ReprocannRequest.filter({ patient_id: patient.id }, "-created_date") : [],
    enabled: !!patient,
  });

  const { data: certificates = [] } = useQuery({
    queryKey: ["reprocannCertificates", patient?.id],
    queryFn: () => patient ? entities.ReprocannCertificate.filter({ patient_id: patient.id }) : [],
    enabled: !!patient,
  });

  const certForRequest = (reqId) => certificates.find((c) => c.request_id === reqId);

  if (!user) {
    return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-stone-400" /></div>;
  }

  if (!patient) {
    return <p className="text-stone-500 text-center py-16">Completa tu perfil de paciente para ver tus solicitudes.</p>;
  }

  if (selected) {
    const cert = certForRequest(selected.id);
    return (
      <div className="max-w-2xl mx-auto space-y-5">
        <button onClick={() => setSelected(null)} className="text-sm text-stone-500 hover:text-stone-900">← Volver</button>
        <div className="bg-white rounded-2xl border border-stone-100 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-stone-900">Solicitud a {selected.doctor_name}</h2>
            <RequestStatusBadge status={selected.status} />
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div><p className="text-stone-400 text-xs">Médico</p><p className="font-medium text-stone-900">{selected.doctor_name}</p></div>
            <div><p className="text-stone-400 text-xs">Monto</p><p className="font-medium text-stone-900">${(selected.amount || 0).toLocaleString("es-AR")} {selected.payment_method?.toUpperCase()}</p></div>
            <div><p className="text-stone-400 text-xs">Método</p><p className="font-medium text-stone-900">{selected.payment_method === "ars" ? "Transferencia ARS" : "USDT"}</p></div>
            <div><p className="text-stone-400 text-xs">Fecha</p><p className="font-medium text-stone-900">{new Date(selected.created_date).toLocaleDateString("es-AR")}</p></div>
          </div>
          {selected.patient_notes && (
            <div><p className="text-stone-400 text-xs mb-1">Motivo de consulta</p><p className="text-sm text-stone-700">{selected.patient_notes}</p></div>
          )}
          {selected.payment_proof_url && (
            <div>
              <p className="text-stone-400 text-xs mb-1">Comprobante de pago</p>
              {selected.payment_method === "ars" ? (
                <a href={selected.payment_proof_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-emerald-600 hover:underline">
                  <Download className="w-3.5 h-3.5" /> Ver comprobante
                </a>
              ) : (
                <p className="font-mono text-xs bg-stone-50 p-2 rounded-lg break-all">{selected.payment_proof_url}</p>
              )}
            </div>
          )}
          {selected.doctor_notes && (
            <div><p className="text-stone-400 text-xs mb-1">Notas del médico</p><p className="text-sm text-stone-700 bg-stone-50 p-3 rounded-xl">{selected.doctor_notes}</p></div>
          )}
          {selected.rejection_reason && (
            <div><p className="text-red-400 text-xs mb-1">Motivo de rechazo</p><p className="text-sm text-red-700 bg-red-50 p-3 rounded-xl">{selected.rejection_reason}</p></div>
          )}
          {cert && (
            <div className="border-t border-stone-100 pt-4 space-y-3">
              <p className="text-sm font-semibold text-emerald-700">✓ Certificado emitido</p>
              <a href={cert.certificate_url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-sm">
                <Download className="w-4 h-4" /> Descargar certificado
              </a>
              <a href={`/VerifyCertificate?id=${cert.id}`} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 w-full h-11 rounded-xl border-2 border-emerald-500 text-emerald-700 font-medium text-sm hover:bg-emerald-50">
                <QrCode className="w-4 h-4" /> Verificar autenticidad
              </a>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Mis solicitudes REPROCANN</h1>
        <p className="text-stone-500 text-sm mt-1">Seguimiento de tus consultas médicas</p>
      </div>
      {isLoading ? (
        <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-stone-400" /></div>
      ) : requests.length === 0 ? (
        <div className="text-center py-16">
          <FileText className="w-12 h-12 text-stone-300 mx-auto mb-3" />
          <p className="text-stone-500 font-medium">No tenés solicitudes todavía</p>
        </div>
      ) : (
        <div className="space-y-3">
          {requests.map((r) => (
            <button
              key={r.id}
              onClick={() => setSelected(r)}
              className="w-full bg-white rounded-2xl border border-stone-100 p-4 flex items-center justify-between hover:shadow-md transition-shadow text-left"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-semibold text-stone-900 truncate">{r.doctor_name}</p>
                  <RequestStatusBadge status={r.status} />
                </div>
                <p className="text-xs text-stone-400 mt-1">
                  {new Date(r.created_date).toLocaleDateString("es-AR", { dateStyle: "medium" })}
                  {" · "}${(r.amount || 0).toLocaleString("es-AR")} {r.payment_method?.toUpperCase()}
                </p>
              </div>
              <ChevronRight className="w-5 h-5 text-stone-300 shrink-0" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}