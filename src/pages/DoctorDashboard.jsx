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
  ChevronDown, ChevronUp, Phone, Mail, ArrowRight,
} from "lucide-react";
import { truncateHash, importPrivateKey, readJsonFile } from "@/lib/reprocannCrypto";
import { countersignDocument } from "@/lib/contracts";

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
        </div>
      ))}
    </div>
  );
}

// ── Bilateral countersign tab ─────────────────────────────────────────────────
function FirmarTab({ doctor }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [privateKey, setPrivateKey] = useState(null);
  const [signingId, setSigningId] = useState(null);
  const [expanded, setExpanded] = useState(null);

  const { data: pending = [], isLoading } = useQuery({
    queryKey: ["pending-bilateral", doctor?.id],
    queryFn: () => entities.Contract.filter({ type: "consentimiento_bilateral", status: "pending_countersign" }),
    enabled: !!doctor,
    refetchInterval: 30000,
  });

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
    setSigningId(contract.id);
    try {
      const patch = await countersignDocument({ contract, doctor, privateKeyJwk: privateKey });
      await entities.Contract.update(contract.id, patch);
      qc.invalidateQueries({ queryKey: ["pending-bilateral"] });
      toast({ title: "Consentimiento firmado", description: `Paciente: ${contract.party_name}` });
    } catch (err) {
      toast({ title: "Error al firmar", description: err.message, variant: "destructive" });
    } finally {
      setSigningId(null);
    }
  };

  if (isLoading) return <div className="flex justify-center py-10"><Loader2 className="w-5 h-5 animate-spin text-stone-400" /></div>;

  return (
    <div className="space-y-5">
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
              <Upload className="w-4 h-4" />
              Cargar clave privada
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
        <div className="space-y-3">
          {pending.map((c) => (
            <div key={c.id} className="bg-white rounded-2xl border border-violet-200 overflow-hidden">
              <div className="p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-violet-50 flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5 text-violet-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-stone-900 truncate">{c.party_name}</p>
                  <p className="text-xs text-stone-500 font-mono">{c.document_hash ? truncateHash(c.document_hash, 12, 8) : "—"}</p>
                  <p className="text-xs text-stone-400">{c.signed_at ? new Date(c.signed_at).toLocaleDateString("es-AR", { dateStyle: "long" }) : "—"}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button onClick={() => setExpanded(expanded === c.id ? null : c.id)} className="p-2 rounded-lg hover:bg-stone-100">
                    {expanded === c.id ? <ChevronUp className="w-4 h-4 text-stone-400" /> : <ChevronDown className="w-4 h-4 text-stone-400" />}
                  </button>
                  <Button size="sm" onClick={() => handleCountersign(c)} disabled={!privateKey || signingId === c.id}
                    className="bg-violet-600 hover:bg-violet-700 text-white">
                    {signingId === c.id ? <Loader2 className="w-4 h-4 animate-spin" /> : "Firmar"}
                  </Button>
                </div>
              </div>
              {expanded === c.id && (
                <div className="border-t border-stone-100 px-4 pb-4">
                  <pre className="text-xs text-stone-600 whitespace-pre-wrap font-sans leading-relaxed bg-stone-50 rounded-xl p-3 max-h-56 overflow-y-auto mt-3">
                    {c.document_text}
                  </pre>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────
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
    { key: "turnos",  label: "Mis turnos",     icon: Calendar },
    { key: "firmar",  label: "Firmar docs",     icon: PenLine },
    { key: "agenda",  label: "Mi agenda",       icon: CalendarDays },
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
