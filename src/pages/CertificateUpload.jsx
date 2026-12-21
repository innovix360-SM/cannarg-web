import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useSearchParams } from "react-router-dom";
import { entities } from "@/api/entities";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, FileUp, KeyRound, ShieldCheck, ExternalLink, CheckCircle2 } from "lucide-react";
import {
  computeFileHash,
  importPrivateKey,
  signHash,
  readJsonFile,
  truncateHash,
} from "@/lib/reprocannCrypto";
import { useToast } from "@/components/ui/use-toast";

const SIGNER_URL = "https://cannarg-sign.workers.dev/sign";

export default function CertificateUpload() {
  const { toast } = useToast();
  const [params] = useSearchParams();
  const requestId = params.get("request_id");

  const [user, setUser] = useState(null);
  const [doctor, setDoctor] = useState(null);
  const [req, setReq] = useState(null);
  const [patient, setPatient] = useState(null);
  const [loading, setLoading] = useState(true);
  const [certificateFile, setCertificateFile] = useState(null);
  const [privateKeyFile, setPrivateKeyFile] = useState(null);
  const [doctorNotes, setDoctorNotes] = useState("");
  const [phase, setPhase] = useState("idle"); // idle | uploading | hashing | signing | anchoring | done | error
  const [cert, setCert] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!requestId) {
      setLoading(false);
      return;
    }
    base44.auth.me().then(async (u) => {
      setUser(u);
      const docs = await entities.Doctor.filter({ user_email: u.email });
      if (!docs[0]) {
        setLoading(false);
        return;
      }
      setDoctor(docs[0]);
      const r = await entities.ReprocannRequest.get(requestId);
      setReq(r);
      if (r.patient_id) {
        try {
          const p = await entities.Patient.get(r.patient_id);
          setPatient(p);
        } catch {}
      }
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [requestId]);

  const handleIssue = async () => {
    setError("");
    if (!certificateFile) return setError("Subí el PDF del certificado.");
    if (!privateKeyFile) return setError("Importá tu clave privada.");
    if (!doctor?.public_key) return setError("Tu perfil no tiene clave pública. Regenerá tu perfil.");

    try {
      // 1. Subir PDF
      setPhase("uploading");
      const { file_url } = await base44.integrations.Core.UploadPublicFile({ file: certificateFile });

      // 2. Hash
      setPhase("hashing");
      const documentHash = await computeFileHash(certificateFile);

      // 3. Importar clave + firmar
      setPhase("signing");
      const jwk = await readJsonFile(privateKeyFile);
      const privateKey = await importPrivateKey(jwk);
      const doctorSignature = await signHash(privateKey, documentHash);

      // 4. Llamar al Cloudflare Worker
      setPhase("anchoring");
      const resp = await fetch(SIGNER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          document_hash: documentHash,
          doctor_signature: doctorSignature,
          doctor_id: doctor.id,
          patient_id: req.patient_id,
          request_id: req.id,
          public_key: doctor.public_key,
        }),
      });

      if (!resp.ok) throw new Error("worker_error");
      const data = await resp.json();

      // 5. Guardar certificado
      const now = new Date().toISOString();
      const created = await entities.ReprocannCertificate.create({
        request_id: req.id,
        patient_id: req.patient_id,
        patient_name: req.patient_name,
        doctor_id: doctor.id,
        doctor_name: doctor.full_name,
        certificate_url: file_url,
        document_hash: documentHash,
        doctor_signature: doctorSignature,
        server_signature: data.server_signature,
        solana_tx_id: data.solana_tx_id,
        issued_at: now,
      });

      // 6. Actualizar solicitud
      await entities.ReprocannRequest.update(req.id, {
        status: "certificate_issued",
        doctor_notes: doctorNotes,
      });

      setCert(created);
      setPhase("done");
      toast({ title: "Certificado emitido correctamente", variant: "success" });
    } catch (err) {
      console.error(err);
      setPhase("error");
      setError("Error al procesar la firma. Intentá de nuevo.");
    }
  };

  if (loading) {
    return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-stone-400" /></div>;
  }

  if (!req || !doctor) {
    return <p className="text-stone-500 text-center py-16">Solicitud no encontrada.</p>;
  }

  // Pantalla de éxito
  if (phase === "done" && cert) {
    return (
      <div className="max-w-xl mx-auto space-y-6 text-center">
        <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-8 h-8 text-emerald-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-stone-900">¡Certificado emitido!</h1>
          <p className="text-stone-500 text-sm mt-1">El hash fue anclado en la blockchain de Solana.</p>
        </div>

        <div className="bg-white rounded-2xl border border-stone-100 p-5 text-left space-y-3">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-stone-400">Tx Solana</p>
            <a href={`https://solscan.io/tx/${cert.solana_tx_id}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-blue-600 hover:underline">
              {truncateHash(cert.solana_tx_id, 10, 8)} <ExternalLink className="w-3 h-3" />
            </a>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wider text-stone-400">Hash del documento</p>
            <p className="font-mono text-xs text-stone-700 break-all">{truncateHash(cert.document_hash, 20, 16)}</p>
          </div>
          <div className="flex gap-2 pt-2">
            <a href={cert.certificate_url} target="_blank" rel="noopener noreferrer" className="flex-1 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium flex items-center justify-center gap-1.5">
              <FileUp className="w-4 h-4" /> Descargar PDF
            </a>
            <a href={`/VerifyCertificate?id=${cert.id}`} target="_blank" rel="noopener noreferrer" className="flex-1 h-10 rounded-xl border-2 border-emerald-500 text-emerald-700 text-sm font-medium flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-4 h-4" /> Verificar
            </a>
          </div>
        </div>

        <a href="/DoctorDashboard" className="inline-block text-emerald-600 font-medium hover:underline">Volver al panel</a>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Emitir certificado REPROCANN</h1>
        <p className="text-stone-500 text-sm mt-1">Firma digital + anclaje en blockchain</p>
      </div>

      {/* Datos del paciente */}
      <div className="bg-white rounded-2xl border border-stone-100 p-5 space-y-3">
        <p className="text-sm font-semibold text-stone-700">Datos del paciente</p>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div><p className="text-stone-400 text-xs">Nombre</p><p className="font-medium text-stone-900">{patient?.full_name || req.patient_name}</p></div>
          <div><p className="text-stone-400 text-xs">DNI</p><p className="font-medium text-stone-900">{patient?.dni_number || "—"}</p></div>
          <div><p className="text-stone-400 text-xs">Provincia</p><p className="font-medium text-stone-900">{patient?.province || "—"}</p></div>
          <div><p className="text-stone-400 text-xs">Condición</p><p className="font-medium text-stone-900">{patient?.medical_condition || "—"}</p></div>
        </div>
        {req.patient_notes && (
          <div className="bg-stone-50 rounded-xl p-3">
            <p className="text-[10px] uppercase tracking-wider text-stone-400 mb-0.5">Motivo de consulta</p>
            <p className="text-sm text-stone-700">{req.patient_notes}</p>
          </div>
        )}
      </div>

      {/* Upload PDF */}
      <div className="bg-white rounded-2xl border border-stone-100 p-5 space-y-3">
        <p className="text-sm font-semibold text-stone-700">Certificado (PDF)</p>
        <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-stone-200 rounded-xl cursor-pointer hover:border-emerald-400 bg-stone-50">
          {certificateFile ? (
            <div className="flex items-center gap-2 text-emerald-600">
              <FileUp className="w-5 h-5" />
              <span className="text-sm font-medium truncate max-w-xs">{certificateFile.name}</span>
            </div>
          ) : (
            <div className="text-center text-stone-400">
              <FileUp className="w-6 h-6 mx-auto mb-1" />
              <span className="text-xs">Subir PDF del certificado</span>
            </div>
          )}
          <input type="file" accept="application/pdf" className="hidden" onChange={(e) => setCertificateFile(e.target.files[0])} />
        </label>
      </div>

      {/* Clave privada */}
      <div className="bg-white rounded-2xl border border-stone-100 p-5 space-y-3">
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-blue-600" />
          <p className="text-sm font-semibold text-stone-700">Clave privada</p>
        </div>
        <p className="text-xs text-stone-500">Importá el archivo JSON que descargaste al crear tu perfil médico. La clave nunca sale de tu navegador.</p>
        <label className="flex flex-col items-center justify-center w-full h-20 border-2 border-dashed border-stone-200 rounded-xl cursor-pointer hover:border-blue-400 bg-stone-50">
          {privateKeyFile ? (
            <span className="text-sm text-blue-600 font-medium truncate max-w-xs">{privateKeyFile.name}</span>
          ) : (
            <span className="text-xs text-stone-400">Seleccionar clave privada (.json)</span>
          )}
          <input type="file" accept="application/json" className="hidden" onChange={(e) => setPrivateKeyFile(e.target.files[0])} />
        </label>
      </div>

      {/* Notas */}
      <div className="bg-white rounded-2xl border border-stone-100 p-5 space-y-2">
        <label className="text-sm font-semibold text-stone-700">Notas para el paciente</label>
        <Textarea value={doctorNotes} onChange={(e) => setDoctorNotes(e.target.value)} className="min-h-20" placeholder="Indicaciones, dosis, recomendaciones..." />
      </div>

      {error && <p className="text-sm text-red-600 bg-red-50 p-3 rounded-xl">{error}</p>}

      <Button
        onClick={handleIssue}
        disabled={phase !== "idle" && phase !== "error"}
        className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-base font-semibold"
      >
        {phase === "uploading" && <><Loader2 className="w-4 h-4 animate-spin" /> Subiendo PDF…</>}
        {phase === "hashing" && <><Loader2 className="w-4 h-4 animate-spin" /> Calculando hash…</>}
        {phase === "signing" && <><Loader2 className="w-4 h-4 animate-spin" /> Firmando…</>}
        {phase === "anchoring" && <><Loader2 className="w-4 h-4 animate-spin" /> Procesando firma y ancla en blockchain…</>}
        {(phase === "idle" || phase === "error") && <><ShieldCheck className="w-4 h-4" /> Emitir certificado</>}
      </Button>
    </div>
  );
}