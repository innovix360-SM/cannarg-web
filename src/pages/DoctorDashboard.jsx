import React, { useEffect, useState } from "react";
import { supabase } from "@/api/supabaseClient";
import { auth } from "@/api/authClient";
import { entities } from "@/api/entities";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import {
  Loader2, Calendar, CalendarDays, Clock, CheckCircle2, FileText,
  Stethoscope, ChevronRight, PenLine, Upload, Users, KeyRound,
  ChevronDown, ChevronUp, Phone, Mail, ArrowRight, Leaf,
  ArrowLeft, RefreshCw, FileDown, Plus, AlertTriangle,
} from "lucide-react";
import { generatePatientReport } from "@/lib/patientReport";
import CredencialSection from "@/components/CredencialSection";

const PROGRAM_LABEL = { reprocann: 'REPROCANN', mendocann: 'REPRO-MENDOZA', libre: 'Sin programa' };
const addMonths = (date, n) => { const d = new Date(date); d.setMonth(d.getMonth() + n); return d; };
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { truncateHash, importPrivateKey, readJsonFile } from "@/lib/reprocannCrypto";
import { countersignDocument } from "@/lib/contracts";

const EMPTY_PRESCRIPTION = {
  historia_clinica: "", patologia: "", tratamientos_previos: "", justificacion: "",
  descripcion_tratamiento: "", dosis: "", concentracion_thc: "", ratio: "",
  frecuencia: "", duracion: "", beneficios: "", consecuencias_denegacion: "", riesgos: "",
  plantas_autorizadas: "", superficie_m2: "", domicilio_cultivo: "",
};

// ── Pending verification screen ───────────────────────────────────────────────
function DoctorPendingScreen({ doctor }) {
  const navigate = useNavigate();
  return (
    <div className="max-w-lg mx-auto space-y-6 py-8 px-4">
      <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-6 space-y-4">
        <div className="flex items-start gap-4">
          <span className="text-3xl">⏳</span>
          <div>
            <p className="font-bold text-lg text-amber-700">Perfil en revisión</p>
            <p className="text-stone-600 text-sm mt-1 leading-relaxed">
              El equipo de Gran Espíritu está verificando tus credenciales. Te avisaremos cuando tu perfil sea aprobado.
            </p>
          </div>
        </div>

        {doctor?.affiliate_number && (
          <div className="bg-white/70 rounded-xl px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-stone-400 uppercase tracking-widest">N° Afiliado</span>
            <span className="font-mono font-bold text-stone-800">{doctor.affiliate_number}</span>
          </div>
        )}

        <div className="space-y-2 pt-1">
          {[
            { label: "Perfil creado", done: true },
            { label: "Revisión de credenciales por Gran Espíritu", done: false, current: true },
            { label: "Perfil habilitado", done: false },
          ].map((step, i) => (
            <div key={i} className="flex items-center gap-3">
              <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                step.done ? 'bg-emerald-500' : step.current ? 'bg-amber-400' : 'bg-stone-200'
              }`}>
                {step.done && <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>}
                {step.current && <div className="w-2 h-2 rounded-full bg-white animate-pulse" />}
              </div>
              <span className={`text-sm ${step.done ? 'text-emerald-700' : step.current ? 'text-stone-900 font-medium' : 'text-stone-400'}`}>{step.label}</span>
            </div>
          ))}
        </div>
      </div>

      <button
        onClick={() => navigate(createPageUrl("DoctorProfile"))}
        className="w-full flex items-center justify-between gap-3 bg-stone-50 hover:bg-stone-100 border border-stone-200 rounded-2xl p-4 text-stone-700 hover:text-stone-900 transition-all"
      >
        <span className="text-sm font-medium">Completar mi perfil</span>
        <ArrowRight className="w-4 h-4 shrink-0" />
      </button>
    </div>
  );
}

// ── Upcoming appointments tab ─────────────────────────────────────────────────
function TurnosTab({ doctor }) {
  const [view, setView] = useState("upcoming");
  const [completingId, setCompletingId] = useState(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const markCompleted = async (appt) => {
    setCompletingId(appt.id);
    try {
      const { error } = await supabase.rpc('complete_appointment', { p_appointment_id: appt.id });
      if (error) throw error;
      toast({ title: "Turno completado", description: "El paciente quedó activo y vinculado al programa." });
      queryClient.invalidateQueries({ queryKey: ["doctor-appointments"] });
    } catch (e) {
      toast({ title: "No se pudo completar el turno", description: e.message || "Intentá de nuevo.", variant: "destructive" });
    } finally {
      setCompletingId(null);
    }
  };

  const { data: appointments = [], isLoading } = useQuery({
    queryKey: ["doctor-appointments", doctor?.id, view],
    queryFn: async () => {
      const now = new Date().toISOString();
      let q = supabase
        .from('appointments')
        .select('*, patients(full_name, affiliate_number, phone, email, programa)')
        .eq('doctor_id', doctor.id)
        .order('scheduled_at', { ascending: view === "upcoming" });

      if (view === "upcoming") {
        q = q.gte('scheduled_at', now).in('status', ['pending', 'confirmed']);
      } else {
        q = q.lt('scheduled_at', now);
      }

      const { data, error } = await q.limit(50);
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!doctor?.id,
  });

  const STATUS_LABEL = { pending: 'Pendiente', confirmed: 'Confirmado', cancelled: 'Cancelado', completed: 'Completado' };
  const STATUS_COLOR = {
    pending:   'bg-amber-100 text-amber-700',
    confirmed: 'bg-emerald-100 text-emerald-700',
    cancelled: 'bg-red-100 text-red-700',
    completed: 'bg-blue-100 text-blue-700',
  };
  const PROGRAM_LABEL = { reprocann: 'REPROCANN', mendocann: 'REPRO-MENDOZA', libre: 'Sin programa' };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {[
          { key: "upcoming", label: "Próximos" },
          { key: "past",     label: "Anteriores" },
        ].map(v => (
          <button key={v.key} onClick={() => setView(v.key)}
            className={`px-4 py-1.5 rounded-xl text-sm font-medium transition-all ${
              view === v.key ? "bg-emerald-600 text-white" : "bg-stone-100 text-stone-500 hover:bg-stone-200"
            }`}>
            {v.label}
          </button>
        ))}
      </div>

      {isLoading && (
        <div className="flex justify-center py-10"><Loader2 className="w-5 h-5 animate-spin text-stone-400" /></div>
      )}

      {!isLoading && appointments.length === 0 && (
        <div className="text-center py-12">
          <CalendarDays className="w-10 h-10 text-stone-300 mx-auto mb-3" />
          <p className="text-stone-500 font-medium">{view === "upcoming" ? "No tenés turnos próximos" : "Sin turnos anteriores"}</p>
        </div>
      )}

      {appointments.map((appt) => (
        <div key={appt.id} className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
                <Users className="w-5 h-5 text-emerald-600" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-stone-900 truncate">
                  {appt.patients?.full_name ?? "Paciente"}
                </p>
                <p className="text-xs text-stone-400 font-mono">
                  {appt.patients?.affiliate_number ?? ""}
                  {appt.patients?.programa ? ` · ${PROGRAM_LABEL[appt.patients.programa] ?? appt.patients.programa}` : ""}
                </p>
              </div>
            </div>
            <span className={`text-xs font-medium px-2 py-1 rounded-full shrink-0 ${STATUS_COLOR[appt.status] ?? 'bg-stone-100 text-stone-600'}`}>
              {STATUS_LABEL[appt.status] ?? appt.status}
            </span>
          </div>

          <div className="flex items-center gap-2 text-sm text-stone-600 bg-stone-50 rounded-xl px-3 py-2">
            <Calendar className="w-4 h-4 text-stone-400 shrink-0" />
            <span>{new Date(appt.scheduled_at).toLocaleString("es-AR", { dateStyle: "long", timeStyle: "short" })}</span>
            {appt.duration_min && <span className="text-stone-400">· {appt.duration_min} min</span>}
          </div>

          {(appt.patients?.phone || appt.patients?.email) && (
            <div className="flex flex-wrap gap-2">
              {appt.patients?.phone && (
                <a href={`tel:${appt.patients.phone}`}
                  className="flex items-center gap-2 text-sm font-medium bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-xl px-3 py-2 transition-colors">
                  <Phone className="w-3.5 h-3.5 shrink-0" />{appt.patients.phone}
                </a>
              )}
              {appt.patients?.email && (
                <a href={`mailto:${appt.patients.email}`}
                  className="flex items-center gap-2 text-sm text-stone-500 hover:text-stone-800 bg-stone-50 hover:bg-stone-100 rounded-xl px-3 py-2 transition-colors">
                  <Mail className="w-3.5 h-3.5 shrink-0" />{appt.patients.email}
                </a>
              )}
            </div>
          )}

          {(appt.status === 'pending' || appt.status === 'confirmed') && (
            <button
              onClick={() => markCompleted(appt)}
              disabled={completingId === appt.id}
              className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-xl px-4 py-2.5 transition-colors disabled:opacity-60"
            >
              {completingId === appt.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              Marcar como completado
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

// ── Prescription form (inside each contract card) ────────────────────────────
function PrescriptionForm({ value, onChange }) {
  const set = (k, v) => onChange({ ...value, [k]: v });
  const field = (label, key, type = "input", required = false, placeholder = "") => (
    <div className="space-y-1">
      <label className="text-xs font-medium text-stone-600">
        {label}{required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {type === "textarea"
        ? <Textarea value={value[key]} onChange={e => set(key, e.target.value)} rows={3}
            placeholder={placeholder} className="rounded-xl text-sm resize-none" />
        : <Input value={value[key]} onChange={e => set(key, e.target.value)}
            placeholder={placeholder} className="rounded-xl h-9 text-sm" />
      }
    </div>
  );

  return (
    <div className="space-y-5 pt-4">
      {/* Historia clínica */}
      <div className="space-y-3">
        <p className="text-xs font-bold text-stone-500 uppercase tracking-widest">Historia clínica</p>
        {field("Resumen de historia clínica", "historia_clinica", "textarea", true, "Antecedentes relevantes del paciente...")}
        {field("Diagnóstico / patología y evolución", "patologia", "textarea", true, "Naturaleza de la patología y su evolución (cláusula SEGUNDO del consentimiento)...")}
        {field("Tratamientos previos", "tratamientos_previos", "textarea", false, "Tratamientos intentados antes de indicar cannabis medicinal...")}
        {field("Justificación del cannabis como alternativa terapéutica", "justificacion", "textarea", true, "Fundamento clínico y científico de la indicación...")}
      </div>

      {/* Tratamiento propuesto */}
      <div className="space-y-3">
        <p className="text-xs font-bold text-stone-500 uppercase tracking-widest">Tratamiento propuesto (cláusula TERCERO)</p>
        {field("Descripción del tratamiento propuesto", "descripcion_tratamiento", "textarea", true, "En qué consiste el procedimiento y cómo se llevará a cabo...")}
        <div className="grid grid-cols-2 gap-3">
          {field("Dosis", "dosis", "input", true, "Ej: 5 gotas, 3 veces/día")}
          {field("Concentración THC", "concentracion_thc", "input", true, "Ej: 3%")}
          {field("Ratio CBD:THC", "ratio", "input", false, "Ej: 20:1")}
          {field("Frecuencia de analítica", "frecuencia", "input", false, "Ej: semestral")}
          {field("Duración del tratamiento", "duracion", "input", false, "Ej: 6 meses, indefinido")}
        </div>
        {field("Beneficios razonables esperados", "beneficios", "textarea", true, "Beneficios que el tratamiento debería traer conforme la patología...")}
        {field("Consecuencias de la denegación del paciente", "consecuencias_denegacion", "textarea", true, "Qué consecuencias tendrá el paciente si se niega a recibir el tratamiento...")}
        {field("Riesgos, complicaciones y efectos adversos", "riesgos", "textarea", true, "Todos los riesgos que pueda tener el paciente al recibir el tratamiento...")}
      </div>

      {/* Autorización de cultivo */}
      <div className="space-y-3">
        <p className="text-xs font-bold text-stone-500 uppercase tracking-widest">Autorización de cultivo</p>
        <div className="space-y-1">
          <label className="text-xs font-medium text-stone-600">N° de plantas autorizadas (1–9)<span className="text-red-500 ml-0.5">*</span></label>
          <Select value={value.plantas_autorizadas} onValueChange={v => set("plantas_autorizadas", v)}>
            <SelectTrigger className="rounded-xl h-9 text-sm"><SelectValue placeholder="Seleccioná" /></SelectTrigger>
            <SelectContent>
              {[1,2,3,4,5,6,7,8,9].map(n => <SelectItem key={n} value={String(n)}>{n} planta{n > 1 ? "s" : ""}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {field("Superficie autorizada (m²)", "superficie_m2", "input", false, "Ej: 6")}
          {field("Domicilio de cultivo", "domicilio_cultivo", "input", false, "Dirección donde se cultivará")}
        </div>
      </div>
    </div>
  );
}

function isPrescriptionComplete(p) {
  return !!(
    p.historia_clinica?.trim() &&
    p.patologia?.trim() &&
    p.justificacion?.trim() &&
    p.descripcion_tratamiento?.trim() &&
    p.dosis?.trim() &&
    p.concentracion_thc?.trim() &&
    p.beneficios?.trim() &&
    p.consecuencias_denegacion?.trim() &&
    p.riesgos?.trim() &&
    p.plantas_autorizadas
  );
}

// ── Bilateral countersign tab ─────────────────────────────────────────────────
function FirmarTab({ doctor }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [privateKey, setPrivateKey] = useState(null);
  const [signingId, setSigningId] = useState(null);
  const [expanded, setExpanded] = useState(null);
  const [prescriptions, setPrescriptions] = useState({});

  const { data: pending = [], isLoading } = useQuery({
    queryKey: ["pending-bilateral", doctor?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('contracts')
        .select('*, patients(full_name, dni_number, city, province, affiliate_number, medical_condition, programa, cobertura_salud)')
        .eq('type', 'consentimiento_bilateral')
        .eq('status', 'pending_countersign')
        .order('signed_at', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!doctor,
    refetchInterval: 30000,
  });

  const getPrescription = (id) => prescriptions[id] ?? { ...EMPTY_PRESCRIPTION };
  const setPrescription = (id, val) => setPrescriptions(prev => ({ ...prev, [id]: val }));

  const handleLoadKey = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const jwk = await readJsonFile(file);
      await importPrivateKey(jwk);
      setPrivateKey(jwk);
      toast({ title: "Clave privada cargada", description: "Podés contrafirmar consentimientos." });
    } catch {
      toast({ title: "Archivo inválido", variant: "destructive" });
    }
    e.target.value = "";
  };

  const handleCountersign = async (contract) => {
    const prescription = getPrescription(contract.id);
    if (!isPrescriptionComplete(prescription)) {
      toast({ title: "Formulario incompleto", description: "Completá todos los campos requeridos antes de firmar.", variant: "destructive" });
      return;
    }
    setSigningId(contract.id);
    try {
      const patient = contract.patients || { full_name: contract.party_name, dni_number: '' };
      const ong = { name: contract.ong_name };
      const patch = await countersignDocument({ contract, doctor, privateKeyJwk: privateKey, prescription, patient, ong });
      await entities.Contract.update(contract.id, patch);
      qc.invalidateQueries({ queryKey: ["pending-bilateral"] });
      toast({ title: "Consentimiento firmado ✓", description: `Paciente: ${contract.party_name}` });
    } catch (err) {
      toast({ title: "Error al firmar", description: err.message, variant: "destructive" });
    } finally {
      setSigningId(null);
    }
  };

  if (isLoading) return <div className="flex justify-center py-10"><Loader2 className="w-5 h-5 animate-spin text-stone-400" /></div>;

  return (
    <div className="space-y-5">
      {/* Key upload */}
      <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
        <div className="flex items-center gap-2">
          <KeyRound className="w-5 h-5 text-stone-500" />
          <h2 className="text-sm font-semibold text-stone-700">Tu clave privada de firma</h2>
          {privateKey && (
            <span className="ml-auto text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Clave cargada ✓
            </span>
          )}
        </div>
        {!privateKey ? (
          <label className="flex items-center gap-2 cursor-pointer w-fit">
            <div className="flex items-center gap-2 px-4 py-2 bg-stone-800 hover:bg-stone-700 text-white text-sm font-medium rounded-xl transition-colors">
              <Upload className="w-4 h-4" /> Cargar clave privada
            </div>
            <input type="file" accept=".json" onChange={handleLoadKey} className="hidden" />
          </label>
        ) : (
          <p className="text-sm text-emerald-700">Clave activa en esta sesión. Podés contrafirmar consentimientos.</p>
        )}
      </div>

      <h3 className="text-sm font-semibold text-stone-700">
        Consentimientos pendientes
        {pending.length > 0 && (
          <span className="ml-2 inline-flex items-center justify-center w-5 h-5 rounded-full bg-violet-600 text-white text-xs font-bold">{pending.length}</span>
        )}
      </h3>

      {pending.length === 0 ? (
        <div className="text-center py-10 text-stone-400 text-sm">No hay consentimientos pendientes de firma</div>
      ) : (
        <div className="space-y-4">
          {pending.map((c) => {
            const presc = getPrescription(c.id);
            const complete = isPrescriptionComplete(presc);
            const isOpen = expanded === c.id;
            const pat = c.patients;
            const PROGRAM_LABEL = { reprocann: 'REPROCANN', mendocann: 'REPRO-MENDOZA', libre: 'Sin programa' };

            return (
              <div key={c.id} className="bg-white rounded-2xl border border-violet-200 overflow-hidden">
                {/* Header */}
                <button className="w-full p-4 flex items-center gap-3 text-left" onClick={() => setExpanded(isOpen ? null : c.id)}>
                  <div className="w-10 h-10 rounded-xl bg-violet-50 flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5 text-violet-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-stone-900">{c.party_name}</p>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      {pat?.affiliate_number && <span className="text-xs font-mono text-stone-400">{pat.affiliate_number}</span>}
                      {pat?.programa && <span className="text-xs text-violet-600 font-medium">{PROGRAM_LABEL[pat.programa] ?? pat.programa}</span>}
                      <span className="text-xs text-stone-400">{c.signed_at ? new Date(c.signed_at).toLocaleDateString("es-AR") : "—"}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {complete && <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200">Listo</span>}
                    {isOpen ? <ChevronUp className="w-4 h-4 text-stone-400" /> : <ChevronDown className="w-4 h-4 text-stone-400" />}
                  </div>
                </button>

                {/* Expanded: prescription form */}
                {isOpen && (
                  <div className="border-t border-stone-100 px-4 pb-6 space-y-4">
                    {/* Patient summary */}
                    {pat && (
                      <div className="bg-stone-50 rounded-xl p-3 mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-stone-600">
                        <span><span className="font-medium">Paciente:</span> {pat.full_name}</span>
                        {pat.dni_number && <span><span className="font-medium">DNI:</span> {pat.dni_number}</span>}
                        {pat.cobertura_salud && <span><span className="font-medium">Cobertura:</span> {pat.cobertura_salud}</span>}
                        {pat.medical_condition && <span className="col-span-2"><span className="font-medium">Condición:</span> {pat.medical_condition}</span>}
                      </div>
                    )}

                    {/* Prescription form */}
                    <div className="bg-violet-50/50 rounded-2xl border border-violet-100 p-4">
                      <p className="text-xs font-bold text-violet-700 uppercase tracking-widest mb-1">Formulario médico — Res. 1780/2025</p>
                      <p className="text-xs text-stone-500 mb-3">Completá estos datos para generar el consentimiento informado definitivo antes de firmarlo.</p>
                      <PrescriptionForm value={presc} onChange={v => setPrescription(c.id, v)} />
                    </div>

                    {/* Sign button */}
                    <div className="flex flex-col gap-2 pt-1">
                      {!complete && (
                        <p className="text-xs text-amber-600 text-center">Completá los campos requeridos (*) para habilitar la firma.</p>
                      )}
                      <Button
                        onClick={() => handleCountersign(c)}
                        disabled={!privateKey || !complete || signingId === c.id}
                        className="w-full h-11 bg-violet-600 hover:bg-violet-700 text-white gap-2"
                      >
                        {signingId === c.id
                          ? <Loader2 className="w-4 h-4 animate-spin" />
                          : <FileText className="w-4 h-4" />
                        }
                        Firmar consentimiento
                      </Button>
                      {!privateKey && (
                        <p className="text-xs text-stone-400 text-center">Cargá tu clave privada primero.</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────
// ── Mis Pacientes ─────────────────────────────────────────────────────────────
function PacientesTab({ doctor }) {
  const [selected, setSelected] = useState(null);
  const { data: patients = [], isLoading } = useQuery({
    queryKey: ["doctor-patients", doctor.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('patients').select('*').eq('doctor_id', doctor.id)
        .order('full_name', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!doctor.id,
  });

  if (selected) {
    return <PacienteDetalle patient={selected} doctor={doctor} onBack={() => setSelected(null)} />;
  }

  return (
    <div className="space-y-3">
      {isLoading && <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-stone-400" /></div>}
      {!isLoading && patients.length === 0 && (
        <div className="text-center py-12 text-stone-400">
          <Users className="w-10 h-10 mx-auto mb-2 text-stone-300" />
          <p className="text-sm">Todavía no tenés pacientes asignados.</p>
          <p className="text-xs mt-1">Un paciente aparece acá cuando completás su turno.</p>
        </div>
      )}
      {patients.map((p) => (
        <button key={p.id} onClick={() => setSelected(p)}
          className="w-full flex items-center justify-between gap-3 bg-white rounded-2xl border border-stone-200 p-4 text-left hover:border-emerald-300 transition-colors">
          <div className="min-w-0">
            <p className="font-semibold text-stone-900 truncate">{p.full_name || "Paciente"}</p>
            <p className="text-xs text-stone-400 font-mono">
              {p.affiliate_number ?? ""}{p.programa ? ` · ${PROGRAM_LABEL[p.programa] ?? p.programa}` : ""}
            </p>
          </div>
          <ChevronRight className="w-5 h-5 text-stone-300 shrink-0" />
        </button>
      ))}
    </div>
  );
}

function Section({ title, icon: Icon, children, action }) {
  return (
    <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {Icon && <Icon className="w-4 h-4 text-emerald-600" />}
          <p className="font-semibold text-stone-900 text-sm">{title}</p>
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

function PacienteDetalle({ patient, doctor, onBack }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [evoText, setEvoText] = useState("");
  const [savingEvo, setSavingEvo] = useState(false);
  const [renewing, setRenewing] = useState(false);
  const [gen, setGen] = useState(false);

  const { data: prescription } = useQuery({
    queryKey: ["patient-prescription", patient.id],
    queryFn: async () => {
      const { data } = await supabase.from('contracts')
        .select('prescription_data, final_document_text, countersigned_at')
        .eq('patient_id', patient.id).eq('type', 'consentimiento_bilateral')
        .order('countersigned_at', { ascending: false }).limit(1).maybeSingle();
      return data;
    },
  });

  const { data: completedAppts = [] } = useQuery({
    queryKey: ["patient-completed-appts", patient.id, doctor.id],
    queryFn: async () => {
      const { data } = await supabase.from('appointments')
        .select('id, scheduled_at')
        .eq('patient_id', patient.id).eq('doctor_id', doctor.id).eq('status', 'completed')
        .order('scheduled_at', { ascending: true });
      return data ?? [];
    },
  });

  const { data: entries = [] } = useQuery({
    queryKey: ["clinical-entries", patient.id],
    queryFn: async () => {
      const { data } = await supabase.from('clinical_entries')
        .select('*').eq('patient_id', patient.id).order('created_at', { ascending: false });
      return data ?? [];
    },
  });

  const evoluciones = entries.filter((e) => e.kind === 'evolucion');
  const renovaciones = entries.filter((e) => e.kind === 'renovacion');

  const inicio = completedAppts[0]?.scheduled_at ? new Date(completedAppts[0].scheduled_at) : null;
  const ultimoControl = completedAppts.length ? new Date(completedAppts[completedAppts.length - 1].scheduled_at) : null;
  const ultimaRenov = renovaciones[0]?.created_at ? new Date(renovaciones[0].created_at) : null;
  const baseRenov = ultimaRenov ?? inicio;
  const proximaRenovacion = baseRenov ? addMonths(baseRenov, 3) : null;
  const proximoControl = ultimoControl ? addMonths(ultimoControl, 12) : null;
  const fmt = (d) => (d ? d.toLocaleDateString("es-AR", { dateStyle: "long" }) : "—");
  const controlSoon = proximoControl && proximoControl > new Date() && (proximoControl - new Date()) <= 30 * 86400000;

  const addEvo = async () => {
    if (!evoText.trim()) return;
    setSavingEvo(true);
    try {
      const { error } = await supabase.from('clinical_entries').insert({
        patient_id: patient.id, doctor_id: doctor.id,
        appointment_id: completedAppts[completedAppts.length - 1]?.id ?? null,
        kind: 'evolucion', note: evoText.trim(),
      });
      if (error) throw error;
      setEvoText("");
      qc.invalidateQueries({ queryKey: ["clinical-entries", patient.id] });
      toast({ title: "Evolución guardada" });
    } catch (e) { toast({ title: "No se pudo guardar", description: e.message, variant: "destructive" }); }
    finally { setSavingEvo(false); }
  };

  const renew = async () => {
    setRenewing(true);
    try {
      const { error } = await supabase.from('clinical_entries').insert({
        patient_id: patient.id, doctor_id: doctor.id, kind: 'renovacion', note: '',
      });
      if (error) throw error;
      qc.invalidateQueries({ queryKey: ["clinical-entries", patient.id] });
      toast({ title: "Tratamiento renovado", description: "Se registró la renovación (seguimiento)." });
    } catch (e) { toast({ title: "No se pudo renovar", description: e.message, variant: "destructive" }); }
    finally { setRenewing(false); }
  };

  const makeReport = async () => {
    setGen(true);
    try {
      await generatePatientReport({ patient, doctor, prescription, evoluciones, renovaciones, proximoControl, proximaRenovacion });
    } catch (e) { toast({ title: "No se pudo generar el informe", description: e.message, variant: "destructive" }); }
    finally { setGen(false); }
  };

  const pd = prescription?.prescription_data || {};
  const hasHistoria = pd.historia_clinica || pd.patologia || patient.medical_condition;

  return (
    <div className="space-y-4">
      <button onClick={onBack} className="flex items-center gap-1.5 text-sm text-stone-500 hover:text-stone-800">
        <ArrowLeft className="w-4 h-4" /> Volver a mis pacientes
      </button>

      <Section title="Datos del paciente" icon={Users} action={
        <button onClick={makeReport} disabled={gen}
          className="flex items-center gap-1.5 text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg px-3 py-1.5 disabled:opacity-60">
          {gen ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileDown className="w-3.5 h-3.5" />} Informe PDF
        </button>
      }>
        <div className="grid sm:grid-cols-2 gap-x-4 gap-y-1 text-sm">
          {[["Nombre", patient.full_name], ["DNI", patient.dni_number], ["N° afiliado", patient.affiliate_number],
            ["Programa", PROGRAM_LABEL[patient.programa] ?? patient.programa], ["Teléfono", patient.phone], ["Email", patient.email]].map(([l, v]) => (
            <div key={l} className="flex justify-between gap-3 border-b border-stone-50 py-1">
              <span className="text-stone-400">{l}</span><span className="text-stone-700 text-right truncate">{v || "—"}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Historia clínica" icon={FileText}>
        {hasHistoria ? (
          <div className="space-y-2 text-sm text-stone-700">
            {patient.medical_condition && <p><span className="text-stone-400">Condición: </span>{patient.medical_condition}</p>}
            {pd.historia_clinica && <p><span className="text-stone-400">Historia: </span>{pd.historia_clinica}</p>}
            {pd.patologia && <p><span className="text-stone-400">Patología: </span>{pd.patologia}</p>}
            {pd.descripcion_tratamiento && <p><span className="text-stone-400">Tratamiento: </span>{pd.descripcion_tratamiento}</p>}
            {(pd.dosis || pd.concentracion_thc) && <p><span className="text-stone-400">Dosis/THC: </span>{[pd.dosis, pd.concentracion_thc].filter(Boolean).join(" · ")}</p>}
          </div>
        ) : <p className="text-sm text-stone-400">Sin receta cargada todavía (se completa al contrafirmar el consentimiento).</p>}
      </Section>

      <Section title="Seguimiento" icon={RefreshCw}>
        <div className="grid sm:grid-cols-2 gap-3">
          <div className="rounded-xl border border-stone-200 p-3">
            <p className="text-xs text-stone-400">Próxima renovación (cada 3 meses)</p>
            <p className="text-sm font-medium text-stone-800 mt-0.5">{fmt(proximaRenovacion)}</p>
            <button onClick={renew} disabled={renewing}
              className="mt-2 flex items-center gap-1.5 text-xs font-medium bg-stone-100 hover:bg-stone-200 rounded-lg px-3 py-1.5 disabled:opacity-60">
              {renewing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />} Renovar tratamiento
            </button>
          </div>
          <div className={`rounded-xl border p-3 ${controlSoon ? "border-amber-300 bg-amber-50" : "border-stone-200"}`}>
            <p className="text-xs text-stone-400">Próximo control (anual)</p>
            <p className="text-sm font-medium text-stone-800 mt-0.5">{fmt(proximoControl)}</p>
            {controlSoon && <p className="mt-1 flex items-center gap-1 text-xs text-amber-700"><AlertTriangle className="w-3.5 h-3.5" /> Control próximo</p>}
          </div>
        </div>
      </Section>

      <Section title="Evolución" icon={PenLine}>
        <div className="space-y-2">
          <Textarea value={evoText} onChange={(e) => setEvoText(e.target.value)} rows={2}
            placeholder="Evolución post-turno…" className="rounded-xl text-sm resize-none" />
          <button onClick={addEvo} disabled={savingEvo || !evoText.trim()}
            className="flex items-center gap-1.5 text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg px-3 py-1.5 disabled:opacity-50">
            {savingEvo ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />} Cargar evolución
          </button>
        </div>
        <div className="space-y-2 pt-1">
          {evoluciones.length === 0 && <p className="text-xs text-stone-400">Sin evoluciones registradas.</p>}
          {evoluciones.map((e) => (
            <div key={e.id} className="rounded-xl bg-stone-50 border border-stone-100 p-3">
              <p className="text-[11px] text-stone-400">{new Date(e.created_at).toLocaleString("es-AR", { dateStyle: "medium", timeStyle: "short" })}</p>
              <p className="text-sm text-stone-700 mt-0.5 whitespace-pre-wrap">{e.note}</p>
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}

export default function DoctorDashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [doctor, setDoctor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("turnos");

  useEffect(() => {
    if (!user?.email) return;
    entities.Doctor.filter({ user_email: user.email })
      .then((docs) => {
        setDoctor(docs[0] ?? null);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [user?.email]);

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="w-6 h-6 animate-spin text-stone-400" />
      </div>
    );
  }

  if (!doctor) {
    return (
      <div className="text-center py-16 space-y-3">
        <Stethoscope className="w-12 h-12 text-stone-300 mx-auto" />
        <p className="text-stone-500 font-medium">Aún no tenés tu perfil médico</p>
        <button onClick={() => navigate(createPageUrl("DoctorProfile"))} className="text-emerald-600 font-medium hover:underline">
          Crear mi perfil médico
        </button>
      </div>
    );
  }

  if (!doctor.is_verified) {
    return <DoctorPendingScreen doctor={doctor} />;
  }

  const TABS = [
    { key: "turnos",    label: "Mis turnos",    icon: Calendar },
    { key: "pacientes", label: "Mis pacientes", icon: Users },
    { key: "firmar",    label: "Firmar docs",   icon: PenLine },
    { key: "agenda",    label: "Mi agenda",     icon: CalendarDays },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-br from-[#0a2f17] to-[#1a5230] rounded-2xl p-6 text-white">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs text-emerald-400 font-semibold uppercase tracking-widest mb-1">
              {doctor.specialty || "Médico"}
            </p>
            <h1 className="text-2xl font-bold">Dr/a. {doctor.full_name}</h1>
            {doctor.matricula && (
              <p className="text-sm text-white/50 mt-0.5">Mat. {doctor.matricula}</p>
            )}
          </div>
          <span className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
            <CheckCircle2 className="w-3.5 h-3.5" /> Verificado
          </span>
        </div>
        {doctor.affiliate_number && (
          <div className="mt-4 inline-flex items-center gap-2 bg-amber-500/15 border border-amber-500/25 rounded-xl px-4 py-2">
            <p className="text-[10px] text-amber-400/70 uppercase tracking-widest">N° Afiliado</p>
            <p className="font-mono font-bold text-amber-300">{doctor.affiliate_number}</p>
          </div>
        )}
      </div>

      <CredencialSection kind="medico" person={doctor} />

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button key={t.key} onClick={() => setActiveTab(t.key)}
              className={`shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                activeTab === t.key ? "bg-emerald-600 text-white shadow-sm" : "bg-white border border-stone-200 text-stone-500 hover:bg-stone-50"
              }`}>
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      {activeTab === "turnos" && <TurnosTab doctor={doctor} />}
      {activeTab === "pacientes" && <PacientesTab doctor={doctor} />}
      {activeTab === "firmar" && <FirmarTab doctor={doctor} />}
      {activeTab === "agenda" && (
        <div className="space-y-4">
          <p className="text-sm text-stone-500">Configurá tus días y horarios de atención desde tu perfil.</p>
          <button
            onClick={() => navigate(createPageUrl("DoctorProfile"))}
            className="flex items-center justify-between gap-3 w-full bg-white border border-stone-200 hover:border-emerald-300 rounded-2xl p-5 text-left transition-all group"
          >
            <div className="flex items-center gap-4">
              <div className="w-11 h-11 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
                <CalendarDays className="w-5 h-5 text-emerald-600" />
              </div>
              <div>
                <p className="font-semibold text-stone-900">Editar disponibilidad</p>
                <p className="text-sm text-stone-400">Días, horarios y duración de turnos</p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-stone-300 group-hover:text-emerald-500 transition-colors shrink-0" />
          </button>
        </div>
      )}
    </div>
  );
}
