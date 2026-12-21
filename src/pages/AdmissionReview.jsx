import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useSearchParams, useNavigate } from "react-router-dom";
import { entities } from "@/api/entities";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/use-toast";
import {
  Loader2, ArrowLeft, Calendar, FileUp, KeyRound, CheckCircle2,
  Download, ExternalLink, ShieldCheck, User,
} from "lucide-react";
import AdmissionStatusBadge from "@/components/reprocann/AdmissionStatusBadge";
import {
  computeFileHash, importPrivateKey, signHash, readJsonFile, truncateHash,
} from "@/lib/reprocannCrypto";

const SIGNER_URL = "https://cannarg-sign.workers.dev/sign";

export default function AdmissionReview() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const requestId = params.get("request_id");

  const [user, setUser] = useState(null);
  const [doctor, setDoctor] = useState(null);
  const [req, setReq] = useState(null);
  const [loading, setLoading] = useState(true);

  const [appointmentDate, setAppointmentDate] = useState("");
  const [appointmentNotes, setAppointmentNotes] = useState("");
  const [docFile, setDocFile] = useState(null);
  const [privateKeyFile, setPrivateKeyFile] = useState(null);
  const [phase, setPhase] = useState("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!requestId) { setLoading(false); return; }
    base44.auth.me().then(async (u) => {
      setUser(u);
      const docs = await entities.Doctor.filter({ user_email: u.email });
      if (docs[0]) setDoctor(docs[0]);
      const r = await entities.AdmissionRequest.get(requestId);
      setReq(r);
      if (r.appointment_date) setAppointmentDate(r.appointment_date);
      if (r.appointment_notes) setAppointmentNotes(r.appointment_notes);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [requestId]);

  const refresh = async () => {
    const r = await entities.AdmissionRequest.get(requestId);
    setReq(r);
  };

  // --- Step 1: Take request + schedule appointment ---
  const handleTake = async () => {
    if (!doctor) return toast({ title: "Creá tu perfil médico primero", variant: "destructive" });
    if (!appointmentDate) return toast({ title: "Elegí fecha y hora del turno", variant: "destructive" });
    setPhase("taking");
    try {
      await entities.AdmissionRequest.update(requestId, {
        doctor_id: doctor.id,
        doctor_name: doctor.full_name,
        appointment_date: appointmentDate,
        appointment_notes: appointmentNotes,
        status: "assigned",
      });
      await refresh();
      toast({ title: "Solicitud asignada y turno pactado", variant: "success" });
      setPhase("idle");
    } catch {
      toast({ title: "Error al asignar", variant: "destructive" });
      setPhase("idle");
    }
  };

  // --- Step 2+3: Upload docs + sign + anchor + generate file ---
  const handleProcess = async () => {
    setError("");
    if (!docFile) return setError("Subí la documentación en PDF.");
    if (!privateKeyFile) return setError("Importá tu clave privada.");
    if (!doctor?.public_key) return setError("Tu perfil no tiene clave pública.");

    try {
      // Upload PDF
      setPhase("uploading");
      const { file_url: docUrl } = await base44.integrations.Core.UploadPublicFile({ file: docFile });

      // Hash
      setPhase("hashing");
      const docHash = await computeFileHash(docFile);

      // Doctor signs the hash
      setPhase("signing");
      const jwk = await readJsonFile(privateKeyFile);
      const privateKey = await importPrivateKey(jwk);
      const doctorSignature = await signHash(privateKey, docHash);

      // Anchor in Solana via Worker
      setPhase("anchoring");
      const resp = await fetch(SIGNER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          document_hash: docHash,
          doctor_signature: doctorSignature,
          doctor_id: doctor.id,
          patient_id: req.patient_id,
          request_id: req.id,
          public_key: doctor.public_key,
        }),
      });
      if (!resp.ok) throw new Error("worker_error");
      const data = await resp.json();

      // Generate signed file with the full transaction
      setPhase("generating");
      const signedData = {
        type: "admission_request",
        request_id: req.id,
        patient: {
          name: req.patient_name,
          dni: req.patient_dni,
          email: req.patient_email,
          phone: req.patient_phone,
          province: req.patient_province,
          city: req.patient_city,
        },
        doctor: { id: doctor.id, name: doctor.full_name },
        medical_condition: req.medical_condition,
        patient_notes: req.patient_notes,
        appointment_date: appointmentDate,
        appointment_notes: appointmentNotes,
        documentation_url: docUrl,
        documentation_hash: docHash,
        patient_signature: req.patient_signature,
        patient_public_key: req.patient_public_key,
        doctor_signature: doctorSignature,
        server_signature: data.server_signature,
        solana_tx_id: data.solana_tx_id,
        timestamp: new Date().toISOString(),
      };
      const file = new File(
        [JSON.stringify(signedData, null, 2)],
        `admission_${req.id}.json`,
        { type: "application/json" }
      );
      const { file_url: signedFileUrl } = await base44.integrations.Core.UploadPublicFile({ file });

      // Update request
      await entities.AdmissionRequest.update(requestId, {
        documentation_url: docUrl,
        documentation_hash: docHash,
        doctor_signature: doctorSignature,
        server_signature: data.server_signature,
        solana_tx_id: data.solana_tx_id,
        signed_file_url: signedFileUrl,
        status: "completed",
      });

      await refresh();
      setPhase("done");
      toast({ title: "Documentación firmada y anclada en Solana", variant: "success" });
    } catch (err) {
      console.error(err);
      setPhase("error");
      setError("Error al procesar la firma. Intentá de nuevo.");
    }
  };

  if (loading) {
    return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-stone-400" /></div>;
  }

  if (!req) {
    return <p className="text-stone-500 text-center py-16">Solicitud no encontrada.</p>;
  }

  // --- Success screen ---
  if (phase === "done" || req.status === "completed") {
    return (
      <div className="max-w-xl mx-auto space-y-6 text-center">
        <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-8 h-8 text-emerald-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-stone-900">¡Proceso completado!</h1>
          <p className="text-stone-500 text-sm mt-1">La solicitud de adhesión fue firmada y anclada en Solana.</p>
        </div>

        <div className="bg-white rounded-2xl border border-stone-100 p-5 text-left space-y-3">
          {req.solana_tx_id && (
            <div>
              <p className="text-[10px] uppercase tracking-wider text-stone-400">Transacción Solana</p>
              <a href={`https://solscan.io/tx/${req.solana_tx_id}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-blue-600 hover:underline">
                {truncateHash(req.solana_tx_id, 10, 8)} <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
          {req.documentation_hash && (
            <div>
              <p className="text-[10px] uppercase tracking-wider text-stone-400">Hash documentación</p>
              <p className="font-mono text-xs text-stone-700 break-all">{truncateHash(req.documentation_hash, 20, 16)}</p>
            </div>
          )}
          <div className="flex flex-col gap-2 pt-2">
            {req.signed_file_url && (
              <a href={req.signed_file_url} target="_blank" rel="noopener noreferrer" className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-sm flex items-center justify-center gap-2">
                <Download className="w-4 h-4" /> Descargar archivo firmado
              </a>
            )}
            {req.documentation_url && (
              <a href={req.documentation_url} target="_blank" rel="noopener noreferrer" className="w-full h-11 rounded-xl border-2 border-stone-200 text-stone-700 font-medium text-sm flex items-center justify-center gap-2 hover:bg-stone-50">
                <FileUp className="w-4 h-4" /> Ver documentación
              </a>
            )}
          </div>
        </div>

        <button onClick={() => navigate("/AdmissionRequests")} className="text-emerald-600 font-medium hover:underline">Volver a solicitudes</button>
      </div>
    );
  }

  // --- Main view ---
  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <button onClick={() => navigate("/AdmissionRequests")} className="flex items-center gap-1 text-sm text-stone-500 hover:text-stone-900">
        <ArrowLeft className="w-4 h-4" /> Volver
      </button>

      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-stone-900">Solicitud de adhesión</h1>
        <AdmissionStatusBadge status={req.status} />
      </div>

      {/* Patient data */}
      <div className="bg-white rounded-2xl border border-stone-100 p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-stone-700">
          <User className="w-4 h-4 text-stone-400" /> Datos del paciente
        </div>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div><p className="text-stone-400 text-xs">Nombre</p><p className="font-medium text-stone-900">{req.patient_name}</p></div>
          <div><p className="text-stone-400 text-xs">DNI</p><p className="font-medium text-stone-900">{req.patient_dni}</p></div>
          <div><p className="text-stone-400 text-xs">Teléfono</p><p className="font-medium text-stone-900">{req.patient_phone || "—"}</p></div>
          <div><p className="text-stone-400 text-xs">Email</p><p className="font-medium text-stone-900 break-all">{req.patient_email}</p></div>
          <div><p className="text-stone-400 text-xs">Ubicación</p><p className="font-medium text-stone-900">{[req.patient_city, req.patient_province].filter(Boolean).join(", ") || "—"}</p></div>
        </div>
        {req.medical_condition && (
          <div><p className="text-stone-400 text-xs mb-0.5">Condición médica</p><p className="text-sm text-stone-700">{req.medical_condition}</p></div>
        )}
        {req.patient_notes && (
          <div className="bg-stone-50 rounded-xl p-3">
            <p className="text-[10px] uppercase tracking-wider text-stone-400 mb-0.5">Notas del paciente</p>
            <p className="text-sm text-stone-700">{req.patient_notes}</p>
          </div>
        )}
        {req.patient_signature && (
          <div className="flex items-center gap-1.5 text-xs text-emerald-600">
            <ShieldCheck className="w-3.5 h-3.5" /> Paciente firmó digitalmente esta solicitud
          </div>
        )}
      </div>

      {/* Step 1: Appointment (pending_assignment) */}
      {req.status === "pending_assignment" && (
        <div className="bg-white rounded-2xl border border-stone-100 p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-stone-700">
            <Calendar className="w-4 h-4 text-emerald-600" /> Pactar turno
          </div>
          <div>
            <label className="text-xs font-medium text-stone-600">Fecha y hora del turno *</label>
            <Input type="datetime-local" value={appointmentDate} onChange={(e) => setAppointmentDate(e.target.value)} className="mt-1" />
          </div>
          <div>
            <label className="text-xs font-medium text-stone-600">Notas para el paciente</label>
            <Textarea value={appointmentNotes} onChange={(e) => setAppointmentNotes(e.target.value)} className="mt-1 min-h-16" placeholder="Indicaciones para la consulta..." />
          </div>
          <Button onClick={handleTake} disabled={phase === "taking"} className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700">
            {phase === "taking" ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            Tomar solicitud y pactar turno
          </Button>
        </div>
      )}

      {/* Step 2+3: Documentation + signing (assigned) */}
      {req.status === "assigned" && (
        <>
          {/* Appointment summary */}
          <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-blue-700 mb-1">
              <Calendar className="w-4 h-4" /> Turno pactado
            </div>
            <p className="text-sm text-blue-800">
              {appointmentDate ? new Date(appointmentDate).toLocaleString("es-AR", { dateStyle: "long", timeStyle: "short" }) : "—"}
            </p>
            {appointmentNotes && <p className="text-xs text-blue-600 mt-1">{appointmentNotes}</p>}
          </div>

          {/* Upload documentation */}
          <div className="bg-white rounded-2xl border border-stone-100 p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-stone-700">
              <FileUp className="w-4 h-4 text-emerald-600" /> Documentación para adhesión
            </div>
            <p className="text-xs text-stone-500">Subí el formulario de solicitud de adhesión al programa REPROCANN firmado.</p>
            <label className="flex flex-col items-center justify-center w-full h-28 border-2 border-dashed border-stone-200 rounded-xl cursor-pointer hover:border-emerald-400 bg-stone-50">
              {docFile ? (
                <span className="text-sm text-emerald-600 font-medium truncate max-w-xs px-3">{docFile.name}</span>
              ) : (
                <div className="text-center text-stone-400">
                  <FileUp className="w-5 h-5 mx-auto mb-1" />
                  <span className="text-xs">Subir PDF</span>
                </div>
              )}
              <input type="file" accept="application/pdf" className="hidden" onChange={(e) => setDocFile(e.target.files[0])} />
            </label>
          </div>

          {/* Private key */}
          <div className="bg-white rounded-2xl border border-stone-100 p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-stone-700">
              <KeyRound className="w-4 h-4 text-blue-600" /> Clave privada
            </div>
            <p className="text-xs text-stone-500">Importá el archivo JSON descargado al crear tu perfil médico. La clave nunca sale del navegador.</p>
            <label className="flex flex-col items-center justify-center w-full h-20 border-2 border-dashed border-stone-200 rounded-xl cursor-pointer hover:border-blue-400 bg-stone-50">
              {privateKeyFile ? (
                <span className="text-sm text-blue-600 font-medium truncate max-w-xs px-3">{privateKeyFile.name}</span>
              ) : (
                <span className="text-xs text-stone-400">Seleccionar clave privada (.json)</span>
              )}
              <input type="file" accept="application/json" className="hidden" onChange={(e) => setPrivateKeyFile(e.target.files[0])} />
            </label>
          </div>

          {error && <p className="text-sm text-red-600 bg-red-50 p-3 rounded-xl">{error}</p>}

          <Button
            onClick={handleProcess}
            disabled={phase !== "idle" && phase !== "error"}
            className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-base font-semibold"
          >
            {phase === "uploading" && <><Loader2 className="w-4 h-4 animate-spin" /> Subiendo documentación…</>}
            {phase === "hashing" && <><Loader2 className="w-4 h-4 animate-spin" /> Calculando hash…</>}
            {phase === "signing" && <><Loader2 className="w-4 h-4 animate-spin" /> Firmando…</>}
            {phase === "anchoring" && <><Loader2 className="w-4 h-4 animate-spin" /> Anclando en Solana…</>}
            {phase === "generating" && <><Loader2 className="w-4 h-4 animate-spin" /> Generando archivo…</>}
            {(phase === "idle" || phase === "error") && <><ShieldCheck className="w-4 h-4" /> Procesar y firmar</>}
          </Button>
        </>
      )}

      {req.status === "rejected" && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
          <p className="text-sm text-red-700 font-medium">Solicitud rechazada</p>
          {req.rejection_reason && <p className="text-xs text-red-600 mt-1">{req.rejection_reason}</p>}
        </div>
      )}
    </div>
  );
}