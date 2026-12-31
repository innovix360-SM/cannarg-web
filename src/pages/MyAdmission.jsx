import React, { useEffect, useState } from "react";
import { auth } from "@/api/authClient";
import { supabase } from "@/api/supabaseClient";

import { useQuery } from "@tanstack/react-query";
import { entities } from "@/api/entities";
import { useAuth } from "@/lib/AuthContext";
import {
  Loader2, FileCheck, Calendar, Download, ExternalLink,
  ShieldCheck, Stethoscope, Clock, ChevronRight, Check,
} from "lucide-react";
import AdmissionStatusBadge from "@/components/reprocann/AdmissionStatusBadge";
import { truncateHash } from "@/lib/reprocannCrypto";
import { MEMBERSHIP_TIERS } from "@/lib/membershipTiers";

function TierSelector({ patient, onChange }) {
  const [saving, setSaving] = useState(null);
  const choose = async (key) => {
    setSaving(key);
    try {
      const { error } = await supabase.rpc("set_membership_tier", { p_tier: key });
      if (error) throw error;
      onChange(key);
    } catch (e) {
      alert(e.message || "No se pudo cambiar el tipo de afiliación.");
    } finally {
      setSaving(null);
    }
  };
  return (
    <div className="bg-white rounded-2xl border border-stone-100 p-5 space-y-4">
      <div>
        <p className="font-semibold text-stone-900">Tipo de afiliación</p>
        <p className="text-xs text-stone-400">Elegí tu plan; podés cambiarlo cuando quieras. (Precios y beneficios a confirmar.)</p>
      </div>
      <div className="grid sm:grid-cols-3 gap-3">
        {MEMBERSHIP_TIERS.map((t) => {
          const current = patient.membership_tier === t.key;
          return (
            <div key={t.key} className={`rounded-xl border-2 p-4 flex flex-col ${current ? "border-emerald-400 bg-emerald-50" : "border-stone-200"}`}>
              <p className="font-bold text-stone-900">{t.label}</p>
              <p className="text-sm text-stone-500 mt-0.5">{t.price != null ? `$${t.price} / ${t.period}` : "Precio a confirmar"}</p>
              <ul className="mt-2 space-y-1 text-xs text-stone-500 flex-1">
                {t.benefits.map((b, i) => (
                  <li key={i} className="flex gap-1.5"><Check className="w-3 h-3 text-emerald-500 mt-0.5 shrink-0" />{b}</li>
                ))}
              </ul>
              <button
                onClick={() => choose(t.key)}
                disabled={current || saving === t.key}
                className={`mt-3 h-9 rounded-lg text-sm font-medium transition-colors disabled:opacity-60 ${current ? "bg-emerald-100 text-emerald-700 cursor-default" : "bg-emerald-600 hover:bg-emerald-700 text-white"}`}
              >
                {saving === t.key ? "Guardando…" : current ? "Plan actual" : "Elegir"}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function MyAdmission() {
  const [user, setUser] = useState(null);
  const [patient, setPatient] = useState(null);

  useEffect(() => {
    auth.me().then(async (u) => {
      setUser(u);
      const patients = await entities.Patient.filter({ email: u.email });
      if (patients[0]) setPatient(patients[0]);
    }).catch(() => {});
  }, []);

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ["admissionRequests", patient?.id],
    queryFn: () => patient ? entities.AdmissionRequest.filter({ patient_id: patient.id }, "-created_date") : [],
    enabled: !!patient,
  });

  if (!user) {
    return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-stone-400" /></div>;
  }

  if (!patient) {
    return (
      <div className="text-center py-16 space-y-3">
        <FileCheck className="w-12 h-12 text-stone-300 mx-auto" />
        <p className="text-stone-500 font-medium">No tenés perfil de paciente</p>
      </div>
    );
  }

  if (isLoading) {
    return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-stone-400" /></div>;
  }

  if (requests.length === 0) {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Mi adhesión</h1>
          <p className="text-stone-500 text-sm mt-1">Elegí tu tipo de afiliación a Gran Espíritu</p>
        </div>
        <TierSelector patient={patient} onChange={(k) => setPatient((p) => ({ ...p, membership_tier: k }))} />
        <div className="text-center py-6 space-y-1">
          <p className="text-sm text-stone-400">Todavía no tenés una solicitud de adhesión a REPROCANN.</p>
          <p className="text-xs text-stone-400">Si no tenés REPROCANN, podés iniciar el trámite desde el registro.</p>
        </div>
      </div>
    );
  }

  const req = requests[0];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Mi adhesión a REPROCANN</h1>
        <p className="text-stone-500 text-sm mt-1">Estado de tu solicitud de adhesión al programa</p>
      </div>

      <TierSelector patient={patient} onChange={(k) => setPatient((p) => ({ ...p, membership_tier: k }))} />

      {/* Status card */}
      <div className="bg-white rounded-2xl border border-stone-100 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center">
              <FileCheck className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <p className="font-semibold text-stone-900">Solicitud de adhesión</p>
              <p className="text-xs text-stone-400">{new Date(req.created_date).toLocaleDateString("es-AR", { dateStyle: "long" })}</p>
            </div>
          </div>
          <AdmissionStatusBadge status={req.status} />
        </div>

        {/* Progreso */}
        <div className="flex items-center gap-1 text-xs">
          <StepDot active label="Enviada" />
          <StepLine active={req.status !== "pending_assignment"} />
          <StepDot active={req.status !== "pending_assignment"} label="Turno" />
          <StepLine active={["documentation_uploaded", "signed", "completed"].includes(req.status)} />
          <StepDot active={["documentation_uploaded", "signed", "completed"].includes(req.status)} label="Docs" />
          <StepLine active={req.status === "completed"} />
          <StepDot active={req.status === "completed"} label="Firmado" />
        </div>
      </div>

      {/* Appointment details */}
      {req.appointment_date && (
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 space-y-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-blue-700">
            <Calendar className="w-4 h-4" /> Turno pactado
          </div>
          <p className="text-sm text-blue-800">
            {new Date(req.appointment_date).toLocaleString("es-AR", { dateStyle: "long", timeStyle: "short" })}
          </p>
          {req.doctor_name && (
            <p className="text-xs text-blue-600 flex items-center gap-1 mt-1">
              <Stethoscope className="w-3 h-3" /> {req.doctor_name}
            </p>
          )}
          {req.appointment_notes && <p className="text-xs text-blue-600 mt-1">{req.appointment_notes}</p>}
        </div>
      )}

      {/* Waiting for assignment */}
      {req.status === "pending_assignment" && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center gap-3">
          <Clock className="w-5 h-5 text-amber-600 shrink-0" />
          <p className="text-sm text-amber-700">Tu solicitud está esperando que un profesional la tome para pactar un turno.</p>
        </div>
      )}

      {/* Patient signature confirmation */}
      {req.patient_signature && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
          <p className="text-sm text-emerald-700">Tu solicitud fue firmada digitalmente. La firma está anclada y es verificable.</p>
        </div>
      )}

      {/* Completed: download signed file */}
      {req.status === "completed" && (
        <div className="bg-white rounded-2xl border border-stone-100 p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
            <ShieldCheck className="w-4 h-4" /> Proceso completado
          </div>

          {req.solana_tx_id && (
            <div>
              <p className="text-[10px] uppercase tracking-wider text-stone-400">Transacción Solana</p>
              <a href={`https://solscan.io/tx/${req.solana_tx_id}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-blue-600 hover:underline mt-0.5">
                <ExternalLink className="w-3.5 h-3.5" /> {truncateHash(req.solana_tx_id, 12, 8)}
              </a>
            </div>
          )}

          {req.documentation_hash && (
            <div>
              <p className="text-[10px] uppercase tracking-wider text-stone-400">Hash documentación</p>
              <p className="font-mono text-xs text-stone-700 break-all">{truncateHash(req.documentation_hash, 20, 16)}</p>
            </div>
          )}

          <div className="flex flex-col gap-2">
            {req.signed_file_url && (
              <a href={req.signed_file_url} target="_blank" rel="noopener noreferrer" className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-sm flex items-center justify-center gap-2">
                <Download className="w-4 h-4" /> Descargar archivo firmado
              </a>
            )}
            {req.documentation_url && (
              <a href={req.documentation_url} target="_blank" rel="noopener noreferrer" className="w-full h-11 rounded-xl border-2 border-stone-200 text-stone-700 font-medium text-sm flex items-center justify-center gap-2 hover:bg-stone-50">
                <Download className="w-4 h-4" /> Ver documentación
              </a>
            )}
          </div>
        </div>
      )}

      {req.status === "rejected" && req.rejection_reason && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
          <p className="text-sm text-red-700 font-medium">Solicitud rechazada</p>
          <p className="text-xs text-red-600 mt-1">{req.rejection_reason}</p>
        </div>
      )}
    </div>
  );
}

function StepDot({ active, label }) {
  return (
    <div className="flex flex-col items-center gap-1 shrink-0">
      <div className={`w-3 h-3 rounded-full ${active ? "bg-emerald-500" : "bg-stone-200"}`} />
      <span className={`text-[9px] ${active ? "text-emerald-600 font-medium" : "text-stone-400"}`}>{label}</span>
    </div>
  );
}

function StepLine({ active }) {
  return <div className={`flex-1 h-0.5 ${active ? "bg-emerald-500" : "bg-stone-200"}`} />;
}
