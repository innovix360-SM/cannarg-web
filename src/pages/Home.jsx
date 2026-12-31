import React, { useState, useEffect } from "react";
import { entities } from "@/api/entities";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { resolveProfileRoute } from "@/lib/profileRouting";
import { isServerPurged } from "@/lib/serverPurged";
import { getTier } from "@/lib/membershipTiers";
import CustodiaOfflineScreen from "@/components/CustodiaOfflineScreen";
import {
  User, ArrowRight, LogIn, ChevronRight,
  Leaf, Shield, FileCheck, Store, FileText, CalendarClock,
  ClipboardList, Calendar, Mail, Lock, Loader2, Phone,
  ShieldCheck, Award, BadgeCheck, Building2, CheckCircle2,
  Eye, EyeOff,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { auth } from "@/api/authClient";
import DispensaryCard from "../components/dispensary/DispensaryCard";

// ── Gran Espíritu Sun + Mountain SVG ─────────────────────────────────────────
function GESunLogo({ className }) {
  return (
    <svg viewBox="0 10 200 102" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="rayG" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#9a7020" />
          <stop offset="100%" stopColor="#e8c547" />
        </linearGradient>
        <linearGradient id="domeG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d4aa30" />
          <stop offset="100%" stopColor="#8a6018" />
        </linearGradient>
      </defs>
      {/* Rays — 9 sharp spikes from dome center (100, 108) */}
      {/* θ=-170° */ }<polygon points="11,92 101,101 99,115" fill="url(#rayG)" opacity="0.9"/>
      {/* θ=-150° */ }<polygon points="22,63 104,102 97,114" fill="url(#rayG)" opacity="0.9"/>
      {/* θ=-130° */ }<polygon points="42,39 105,104 95,113" fill="url(#rayG)" opacity="0.9"/>
      {/* θ=-110° */ }<polygon points="69,23 107,106 93,110" fill="url(#rayG)" opacity="0.9"/>
      {/* θ=-90°  */ }<polygon points="100,18 107,108 93,108" fill="url(#rayG)" opacity="0.9"/>
      {/* θ=-70°  */ }<polygon points="131,23 107,110 93,106" fill="url(#rayG)" opacity="0.9"/>
      {/* θ=-50°  */ }<polygon points="158,39 105,113 95,104" fill="url(#rayG)" opacity="0.9"/>
      {/* θ=-30°  */ }<polygon points="178,63 104,114 96,102" fill="url(#rayG)" opacity="0.9"/>
      {/* θ=-10°  */ }<polygon points="189,92 101,115 99,101" fill="url(#rayG)" opacity="0.9"/>
      {/* Half dome */}
      <path d="M 35 108 A 65 65 0 0 1 165 108 Z" fill="url(#domeG)" />
      {/* Mountains */}
      <path d="M 40 108 L 70 68 L 87 82 L 100 56 L 113 82 L 130 68 L 160 108 Z" fill="#0d3b1a" />
      {/* Snow highlights */}
      <path d="M 70 68 L 78 78 L 85 74 L 76 70 Z" fill="white" fillOpacity="0.22" />
      <path d="M 100 56 L 108 72 L 112 68 L 104 58 Z" fill="white" fillOpacity="0.22" />
      <path d="M 130 68 L 124 70 L 120 74 L 128 78 Z" fill="white" fillOpacity="0.22" />
    </svg>
  );
}

// ── Patient status screen (shown while not active) ───────────────────────────
function PatientStatusScreen({ patient }) {
  const navigate = useNavigate();
  const { data: nextAppointment } = useQuery({
    queryKey: ["status-next-appointment", patient?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from('appointments')
        .select('*, doctors(full_name, specialty)')
        .eq('patient_id', patient.id)
        .gte('scheduled_at', new Date().toISOString())
        .in('status', ['pending', 'confirmed'])
        .order('scheduled_at', { ascending: true })
        .limit(1)
        .maybeSingle();
      return data;
    },
    enabled: !!patient?.id,
  });
  const STATUS_CONFIG = {
    pending_approval: {
      icon: "⏳",
      color: "amber",
      title: "Solicitud en revisión",
      message: "El equipo de Gran Espíritu está revisando tus datos. Te avisaremos cuando tu alta sea aprobada.",
      steps: [
        { label: "Registro completado", done: true },
        { label: "Contratos firmados", done: true },
        { label: "Turno con el médico", done: false, current: true },
        { label: "Vinculación al programa", done: false },
      ],
    },
    pending_reprocann: {
      icon: "📋",
      color: "blue",
      title: "Alta aprobada — pendiente REPROCANN",
      message: "Tu alta fue aprobada por Gran Espíritu. Tu expediente fue presentado ante el Ministerio de Salud. Tu adhesión quedará activa una vez que REPROCANN/REPRO-MENDOZA confirme la inscripción.",
      steps: [
        { label: "Registro completado", done: true },
        { label: "Contratos firmados", done: true },
        { label: "Alta aprobada por Gran Espíritu", done: true },
        { label: "Aprobación REPROCANN/Ministerio", done: false, current: true },
      ],
    },
    rejected: {
      icon: "❌",
      color: "red",
      title: "Solicitud rechazada",
      message: "Tu solicitud no fue aprobada. Contactate con la ONG para más información.",
      steps: [],
    },
  };

  const cfg = STATUS_CONFIG[patient.status] ?? STATUS_CONFIG.pending_approval;
  const colorMap = {
    amber: { bg: "bg-amber-500/10", border: "border-amber-500/30", text: "text-amber-300", dot: "bg-amber-400" },
    blue:  { bg: "bg-blue-500/10",  border: "border-blue-500/30",  text: "text-blue-300",  dot: "bg-blue-400" },
    red:   { bg: "bg-red-500/10",   border: "border-red-500/30",   text: "text-red-300",   dot: "bg-red-400" },
  };
  const c = colorMap[cfg.color];

  return (
    <div className="max-w-lg mx-auto space-y-6 py-8 px-4">
      <div className={`${c.bg} border ${c.border} rounded-2xl p-6 space-y-4`}>
        <div className="flex items-start gap-4">
          <span className="text-3xl">{cfg.icon}</span>
          <div>
            <p className={`font-bold text-lg ${c.text}`}>{cfg.title}</p>
            <p className="text-white/60 text-sm mt-1 leading-relaxed">{cfg.message}</p>
          </div>
        </div>

        {patient.affiliate_number && (
          <div className="bg-white/5 rounded-xl px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-white/40 uppercase tracking-widest">N° Afiliado</span>
            <span className="font-mono font-bold text-white">{patient.affiliate_number}</span>
          </div>
        )}

        {cfg.steps.length > 0 && (
          <div className="space-y-2 pt-2">
            {cfg.steps.map((step, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                  step.done ? 'bg-emerald-500' : step.current ? c.dot : 'bg-white/10'
                }`}>
                  {step.done && <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>}
                  {step.current && <div className="w-2 h-2 rounded-full bg-white animate-pulse" />}
                </div>
                <span className={`text-sm ${step.done ? 'text-emerald-300' : step.current ? 'text-white font-medium' : 'text-white/40'}`}>{step.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {patient.status !== 'rejected' && (
        <div className="space-y-2">
          {nextAppointment ? (
            <div className="bg-emerald-500/10 border border-emerald-500/25 rounded-2xl p-4 space-y-1">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-emerald-300 shrink-0" />
                <span className="text-xs font-semibold uppercase tracking-widest text-emerald-300">Tu turno</span>
                <span className={`ml-auto text-[11px] font-medium px-2 py-0.5 rounded-full ${nextAppointment.status === 'confirmed' ? 'bg-emerald-500/20 text-emerald-200' : 'bg-amber-500/20 text-amber-200'}`}>
                  {nextAppointment.status === 'confirmed' ? 'Confirmado' : 'Pendiente'}
                </span>
              </div>
              <p className="text-sm text-white font-medium">Dr/a. {nextAppointment.doctors?.full_name ?? '—'}</p>
              <p className="text-sm text-white/70">{new Date(nextAppointment.scheduled_at).toLocaleString("es-AR", { dateStyle: "long", timeStyle: "short" })}</p>
            </div>
          ) : (
            <button onClick={() => navigate(createPageUrl("BookDoctor"))} className="w-full flex items-center justify-between gap-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl p-4 text-white/70 hover:text-white transition-all">
              <span className="text-sm">¿Todavía no reservaste tu turno médico?</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          )}
          <button onClick={() => navigate(createPageUrl("Doctors"))} className="w-full text-center text-sm text-emerald-300/70 hover:text-emerald-300 transition-colors py-1">
            Ver perfil del médico
          </button>
        </div>
      )}

      <button onClick={() => navigate(createPageUrl("Profile"))} className="w-full text-center text-sm text-white/30 hover:text-white/60 transition-colors py-2">
        Ver mi perfil
      </button>
    </div>
  );
}

// ── Patient dashboard (shown when patient status = active) ────────────────────
function PatientDashboard({ patient }) {
  const navigate = useNavigate();

  const { data: nextAppointment } = useQuery({
    queryKey: ["next-appointment", patient?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from('appointments')
        .select('*, doctors(full_name, specialty, phone, email)')
        .eq('patient_id', patient.id)
        .gte('scheduled_at', new Date().toISOString())
        .in('status', ['pending', 'confirmed'])
        .order('scheduled_at', { ascending: true })
        .limit(1)
        .maybeSingle();
      return data;
    },
    enabled: !!patient?.id,
  });

  const { data: cabeceraDoctor } = useQuery({
    queryKey: ["cabecera-doctor", patient?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from('appointments')
        .select('doctors(full_name, specialty, phone, email)')
        .eq('patient_id', patient.id)
        .eq('status', 'completed')
        .order('scheduled_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      return data?.doctors ?? null;
    },
    enabled: !!patient?.id,
  });

  const { data: dispensaries = [] } = useQuery({
    queryKey: ["dispensaries-top"],
    queryFn: () => entities.Dispensary.filter({ is_enabled: true }, "-created_at", 4),
  });

  const PROGRAM_LABEL = { reprocann: 'REPROCANN', mendocann: 'REPRO-MENDOZA', libre: 'Sin programa' };
  const currentTier = getTier(patient.membership_tier);

  return (
    <div className="space-y-6">
      {/* Hero card */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#0a2f17] via-[#0d3b1e] to-[#1a5230] rounded-3xl p-7 text-white">
        <div className="absolute top-0 right-0 w-56 h-56 bg-amber-500/5 rounded-full -translate-y-1/2 translate-x-1/4" />
        <div className="relative">
          <div className="flex items-center gap-2 mb-2">
            <GESunLogo className="w-7 h-auto" />
            <span className="text-amber-400 text-xs font-semibold tracking-widest uppercase">Gran Espíritu</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold">
            Hola, {patient?.full_name?.split(" ")[0] || "Paciente"}
          </h1>
          {patient?.affiliate_number && (
            <div className="mt-4 inline-flex items-center gap-3 bg-amber-500/15 border border-amber-500/25 rounded-xl px-4 py-2.5">
              <div>
                <p className="text-[10px] text-amber-400/70 uppercase tracking-widest">N° Afiliado</p>
                <p className="font-mono font-bold text-amber-300 text-lg leading-none mt-0.5">{patient.affiliate_number}</p>
              </div>
              {patient.programa && (
                <span className="text-xs text-amber-400/60 border-l border-amber-500/20 pl-3">
                  {PROGRAM_LABEL[patient.programa] ?? patient.programa}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Estado del programa */}
      <div className="flex items-center gap-3 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl px-5 py-4">
        <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
        <div className="min-w-0">
          <p className="text-xs font-semibold text-emerald-400 uppercase tracking-widest">Perfil activo y vinculado al programa</p>
          <p className="text-sm text-white/60 mt-0.5 truncate">
            {patient.programa
              ? `${PROGRAM_LABEL[patient.programa] ?? patient.programa} · Asociación Civil Gran Espíritu`
              : "Asociación Civil Gran Espíritu"}
          </p>
        </div>
      </div>

      {/* Resumen del paciente */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="bg-white/[0.03] border border-white/[0.07] rounded-2xl p-5">
          <p className="text-xs font-semibold text-white/40 uppercase tracking-widest mb-3">Datos personales</p>
          <dl className="space-y-1.5 text-sm">
            {[
              ["Nombre", patient.full_name],
              ["DNI", patient.dni_number],
              ["Email", patient.email],
              ["Teléfono", patient.phone],
              ["Provincia", patient.provincia || patient.province],
              ["Ciudad", patient.city],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-3">
                <dt className="text-white/40 shrink-0">{label}</dt>
                <dd className="text-white/80 text-right truncate">{value || "—"}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="space-y-4">
          <div className="bg-white/[0.03] border border-white/[0.07] rounded-2xl p-5">
            <p className="text-xs font-semibold text-white/40 uppercase tracking-widest mb-2">Médico de cabecera</p>
            {cabeceraDoctor ? (
              <>
                <p className="text-white font-medium">Dr/a. {cabeceraDoctor.full_name}</p>
                {cabeceraDoctor.specialty && <p className="text-sm text-white/50 mt-0.5">{cabeceraDoctor.specialty}</p>}
              </>
            ) : (
              <p className="text-sm text-white/40">Aún sin asignar</p>
            )}
          </div>

          <div className="bg-white/[0.03] border border-white/[0.07] rounded-2xl p-5">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-white/40 uppercase tracking-widest">Tipo de afiliación</p>
              <button onClick={() => navigate(createPageUrl("MyAdmission"))} className="text-xs text-emerald-300/70 hover:text-emerald-300">
                {currentTier ? "Cambiar" : "Elegir"}
              </button>
            </div>
            {currentTier
              ? <p className="text-amber-300 font-bold text-lg">{currentTier.label}</p>
              : <p className="text-sm text-white/40">Sin definir</p>}
          </div>
        </div>
      </div>

      {/* Próximo turno */}
      {nextAppointment ? (
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-blue-100 flex items-center justify-center shrink-0">
              <CalendarClock className="w-5 h-5 text-blue-600" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-blue-500 uppercase tracking-wider">Próximo turno</p>
              <p className="font-semibold text-stone-900 mt-0.5">
                Dr/a. {nextAppointment.doctors?.full_name ?? "—"}
              </p>
              <p className="text-sm text-stone-500">
                {new Date(nextAppointment.scheduled_at).toLocaleString("es-AR", { dateStyle: "long", timeStyle: "short" })}
              </p>
            </div>
            <span className={`text-xs font-medium px-2 py-1 rounded-full shrink-0 ${
              nextAppointment.status === 'confirmed' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
            }`}>
              {nextAppointment.status === 'confirmed' ? 'Confirmado' : 'Pendiente'}
            </span>
          </div>
          {nextAppointment.doctors?.phone && (
            <a href={`tel:${nextAppointment.doctors.phone}`}
              className="flex items-center gap-2 text-sm text-blue-700 font-medium bg-blue-100 hover:bg-blue-200 rounded-xl px-4 py-2.5 transition-colors">
              <Phone className="w-4 h-4 shrink-0" />
              {nextAppointment.doctors.phone}
              <span className="ml-auto text-xs text-blue-500">Llamar al médico</span>
            </a>
          )}
        </div>
      ) : (
        <button
          onClick={() => navigate(createPageUrl("BookDoctor"))}
          className="w-full flex items-center gap-4 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-2xl p-4 text-left transition-colors group"
        >
          <div className="w-11 h-11 rounded-xl bg-blue-100 flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5 text-blue-600" />
          </div>
          <div className="flex-1">
            <p className="font-semibold text-stone-900">Reservar turno médico</p>
            <p className="text-sm text-stone-500">Elegí médico, día y hora disponible</p>
          </div>
          <ArrowRight className="w-4 h-4 text-blue-400 group-hover:translate-x-1 transition-transform shrink-0" />
        </button>
      )}

      {/* Acciones principales */}
      <div className="grid grid-cols-2 gap-3">
        {[
          { icon: FileText,     label: "Mis documentos",  desc: "Contratos y formularios", page: "PatientDocumentos", color: "bg-violet-50 text-violet-600 border-violet-200" },
          { icon: Store,        label: "Dispensario",     desc: "Productos disponibles",   page: "Dispensaries",      color: "bg-emerald-50 text-emerald-600 border-emerald-200" },
          { icon: ClipboardList,label: "Mi adhesión",     desc: "Estado del programa",     page: "MyAdmission",       color: "bg-amber-50 text-amber-600 border-amber-200" },
          { icon: User,         label: "Mi perfil",       desc: "Datos y credencial",      page: "Profile",           color: "bg-stone-50 text-stone-600 border-stone-200" },
        ].map(({ icon: Icon, label, desc, page, color }) => (
          <button
            key={page}
            onClick={() => navigate(createPageUrl(page))}
            className={`flex flex-col gap-3 bg-white border rounded-2xl p-4 text-left hover:shadow-md transition-all ${color.split(' ').find(c => c.startsWith('border-'))}`}
          >
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${color.split(' ').filter(c => c.startsWith('bg-') || c.startsWith('text-')).join(' ')}`}>
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <p className="font-semibold text-stone-900 text-sm">{label}</p>
              <p className="text-xs text-stone-400 mt-0.5">{desc}</p>
            </div>
          </button>
        ))}
      </div>

      {/* Tienda Gran Espíritu */}
      <a
        href="https://granespirituseeds.store"
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center justify-between gap-4 rounded-2xl bg-gradient-to-br from-amber-800/90 to-amber-950 p-5 text-white hover:opacity-90 transition-opacity group"
      >
        <div className="flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-amber-500/20 flex items-center justify-center shrink-0">
            <Store className="w-5 h-5 text-amber-300" />
          </div>
          <div>
            <p className="font-bold text-amber-200">Tienda Gran Espíritu</p>
            <p className="text-sm text-amber-400/70">granespirituseeds.store</p>
          </div>
        </div>
        <ArrowRight className="w-5 h-5 text-amber-400 group-hover:translate-x-1 transition-transform shrink-0" />
      </a>

      {dispensaries.length > 0 && (
        <div>
          <h2 className="text-base font-semibold text-stone-900 mb-3">Dispensarios habilitados</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {dispensaries.map((d) => <DispensaryCard key={d.id} dispensary={d} />)}
          </div>
        </div>
      )}
    </div>
  );
}

// ── GE ONG Landing page (public) ──────────────────────────────────────────────
function GELanding({ navigate }) {
  const [showPatientOptions, setShowPatientOptions] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [loginId, setLoginId] = useState("");
  const [loginPw, setLoginPw] = useState("");
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError("");
    setLoginLoading(true);
    try {
      await auth.login(loginId.trim(), loginPw);
      window.location.href = "/";
    } catch {
      setLoginError("Email o contraseña incorrectos.");
    } finally {
      setLoginLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Radial glow behind logo */}
      <div
        className="absolute inset-x-0 top-0 h-[60vh] pointer-events-none"
        style={{ background: "radial-gradient(ellipse 60% 50% at 50% 10%, rgba(197,165,42,0.12) 0%, transparent 70%)" }}
      />

      {/* Top-right login button */}
      <div className="relative flex justify-end px-6 pt-6">
        <button
          onClick={() => { setShowLogin(!showLogin); setShowPatientOptions(false); setLoginError(""); }}
          className="flex items-center gap-2 text-sm font-medium text-amber-400/70 hover:text-amber-300 transition-colors"
        >
          <LogIn className="w-4 h-4" />
          {showLogin ? "Volver" : "Ya tengo cuenta"}
        </button>
      </div>

      {/* Main content */}
      <div className="relative flex flex-col items-center justify-center min-h-[88vh] px-4 pb-10">

        {/* Logo */}
        <div className="mb-6 flex flex-col items-center select-none">
          <img
            src="/logo-gran-espiritu.png"
            alt="Gran Espíritu ONG"
            className="w-72 sm:w-96 h-auto"
            draggable={false}
          />
        </div>

        {/* Tagline */}
        <p className="text-white/40 text-center max-w-sm text-sm mb-12 leading-relaxed">
          Acceso al cannabis medicinal con acompañamiento profesional y cumplimiento normativo.
        </p>

        {/* Entry options */}
        {showLogin ? (
          /* ── Inline login form ── */
          <div className="w-full max-w-sm">
            <h2 className="text-xl font-bold text-white text-center mb-1">Ingresá a tu cuenta</h2>
            <p className="text-white/40 text-sm text-center mb-7">Usá tu número de afiliado y contraseña</p>

            {loginError && (
              <div className="mb-4 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm text-center">
                {loginError}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30 pointer-events-none" />
                <input
                  type="email"
                  autoComplete="email"
                  placeholder="tu@email.com"
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  autoFocus
                  required
                  className="w-full h-12 pl-10 pr-4 rounded-xl bg-white/[0.07] border border-white/10 text-white placeholder:text-white/25 text-sm focus:outline-none focus:border-amber-500/50 focus:bg-white/[0.10] transition-all"
                />
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30 pointer-events-none" />
                <input
                  type={showLoginPw ? "text" : "password"}
                  placeholder="Contraseña"
                  value={loginPw}
                  onChange={(e) => setLoginPw(e.target.value)}
                  required
                  className="w-full h-12 pl-10 pr-10 rounded-xl bg-white/[0.07] border border-white/10 text-white placeholder:text-white/25 text-sm focus:outline-none focus:border-amber-500/50 focus:bg-white/[0.10] transition-all"
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setShowLoginPw((s) => !s)}
                  aria-label={showLoginPw ? "Ocultar contraseña" : "Mostrar contraseña"}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/70"
                >
                  {showLoginPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <button
                type="submit"
                disabled={loginLoading}
                className="w-full h-12 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-stone-900 font-semibold text-sm transition-colors flex items-center justify-center gap-2"
              >
                {loginLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Ingresar"}
              </button>
            </form>

            <div className="mt-5 flex items-center justify-between text-xs">
              <button onClick={() => navigate("/ForgotPassword")} className="text-white/30 hover:text-white/60 transition-colors">
                ¿Olvidaste tu contraseña?
              </button>
              <button onClick={() => { setShowLogin(false); setShowPatientOptions(false); }} className="text-amber-400/60 hover:text-amber-400 transition-colors">
                Registrarme
              </button>
            </div>
          </div>
        ) : !showPatientOptions ? (
          <div className="w-full max-w-sm">
            {/* Pacientes */}
            <button
              onClick={() => setShowPatientOptions(true)}
              className="group relative w-full bg-white/[0.04] hover:bg-white/[0.08] border border-amber-500/20 hover:border-amber-500/50 rounded-2xl p-7 text-left transition-all duration-300 hover:shadow-2xl hover:shadow-amber-900/20"
            >
              <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center mb-4 group-hover:bg-amber-500/20 transition-colors">
                <User className="w-6 h-6 text-amber-400" />
              </div>
              <h2 className="text-xl font-bold text-white mb-1.5">Pacientes</h2>
              <p className="text-sm text-white/40 leading-relaxed">Registrate y accedé al tratamiento con cannabis medicinal</p>
              <div className="mt-5 flex items-center gap-1.5 text-sm font-semibold text-amber-400">
                Ver opciones <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </button>
          </div>
        ) : (
          /* Patient sub-options */
          <div className="w-full max-w-lg">
            <button
              onClick={() => setShowPatientOptions(false)}
              className="text-sm text-white/40 hover:text-white/70 mb-6 flex items-center gap-1.5 transition-colors"
            >
              ← Volver
            </button>
            <p className="text-white/40 text-sm mb-5 text-center">¿Cuál es tu situación actual?</p>
            <div className="space-y-3">

              {/* Con REPROCANN */}
              <button
                onClick={() => navigate(createPageUrl("Onboarding") + "?programa=reprocann")}
                className="group w-full bg-white/[0.04] hover:bg-white/[0.08] border border-amber-500/20 hover:border-amber-500/40 rounded-xl px-5 py-4 text-left flex items-center gap-4 transition-all duration-200"
              >
                <div className="w-11 h-11 rounded-xl bg-amber-500/10 flex items-center justify-center shrink-0">
                  <Shield className="w-5 h-5 text-amber-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-white">Con REPROCANN</p>
                  <p className="text-xs text-white/40 mt-0.5">Tengo credencial del programa nacional</p>
                </div>
                <ChevronRight className="w-4 h-4 text-white/25 group-hover:text-amber-400 shrink-0 transition-colors" />
              </button>

              {/* Con REPRO-MENDOZA */}
              <button
                onClick={() => navigate(createPageUrl("Onboarding") + "?programa=mendocann")}
                className="group w-full bg-white/[0.04] hover:bg-white/[0.08] border border-violet-500/20 hover:border-violet-500/40 rounded-xl px-5 py-4 text-left flex items-center gap-4 transition-all duration-200"
              >
                <div className="w-11 h-11 rounded-xl bg-violet-500/10 flex items-center justify-center shrink-0">
                  <FileCheck className="w-5 h-5 text-violet-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-white">Con REPRO-MENDOZA</p>
                  <p className="text-xs text-white/40 mt-0.5">Inscripto en el programa provincial de Mendoza · Res. 151/2026</p>
                </div>
                <ChevronRight className="w-4 h-4 text-white/25 group-hover:text-violet-400 shrink-0 transition-colors" />
              </button>

              {/* Sin programa */}
              <button
                onClick={() => navigate(createPageUrl("Onboarding") + "?programa=alta")}
                className="group w-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 hover:border-white/20 rounded-xl px-5 py-4 text-left flex items-center gap-4 transition-all duration-200"
              >
                <div className="w-11 h-11 rounded-xl bg-white/[0.07] flex items-center justify-center shrink-0">
                  <Leaf className="w-5 h-5 text-white/50" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-white">Sin programa</p>
                  <p className="text-xs text-white/40 mt-0.5">Quiero iniciar el trámite o no estoy inscripto aún</p>
                </div>
                <ChevronRight className="w-4 h-4 text-white/25 group-hover:text-white/60 shrink-0 transition-colors" />
              </button>
            </div>
          </div>
        )}

        {/* Footer */}
        <p className="mt-14 text-white/20 text-xs text-center">
          Cannabis medicinal · Mendoza, Argentina
        </p>
      </div>

      {/* Certifications / Habilitaciones */}
      <div className="relative w-full border-t border-white/[0.06] py-16 px-4">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-center justify-center gap-2 mb-2">
            <ShieldCheck className="w-4 h-4 text-amber-400/60" />
            <p className="text-xs font-semibold tracking-widest uppercase text-amber-400/60">Habilitaciones vigentes</p>
          </div>
          <p className="text-center text-white/25 text-xs mb-10">
            Gran Espíritu opera bajo cumplimiento normativo completo a nivel nacional y provincial.
          </p>

          <div className="grid sm:grid-cols-2 gap-4">

            {/* Ministerio de Salud */}
            <div className="bg-white/[0.03] border border-white/[0.07] rounded-2xl p-5 flex gap-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0 mt-0.5">
                <Building2 className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <p className="text-xs font-semibold text-emerald-400 mb-0.5">Ministerio de Salud de la Nación</p>
                <p className="text-sm font-medium text-white/80 leading-snug">Organizaciones de la Sociedad Civil Vinculadas a la Salud</p>
                <p className="text-xs text-white/35 mt-1.5">Legajo RL-2022-102702944</p>
              </div>
            </div>

            {/* INASE */}
            <div className="bg-white/[0.03] border border-white/[0.07] rounded-2xl p-5 flex gap-4">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0 mt-0.5">
                <Award className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <p className="text-xs font-semibold text-amber-400 mb-0.5">INASE</p>
                <p className="text-sm font-medium text-white/80 leading-snug">Registro Nacional de Comercio y Fiscalización de Semillas</p>
                <p className="text-xs text-white/35 mt-1.5">N° 13259/A · Vence 31/03/2027</p>
              </div>
            </div>

            {/* REPROCANN */}
            <div className="bg-white/[0.03] border border-white/[0.07] rounded-2xl p-5 flex gap-4">
              <div className="w-10 h-10 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center shrink-0 mt-0.5">
                <BadgeCheck className="w-5 h-5 text-violet-400" />
              </div>
              <div>
                <p className="text-xs font-semibold text-violet-400 mb-0.5">REPROCANN — Nación</p>
                <p className="text-sm font-medium text-white/80 leading-snug">Programa Nacional de Cannabis Medicinal</p>
                <p className="text-xs text-white/35 mt-1.5">Ley 27.350 · Res. 2654/2022</p>
              </div>
            </div>

            {/* REPRO-MENDOZA */}
            <div className="bg-white/[0.03] border border-white/[0.07] rounded-2xl p-5 flex gap-4">
              <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center shrink-0 mt-0.5">
                <ShieldCheck className="w-5 h-5 text-sky-400" />
              </div>
              <div>
                <p className="text-xs font-semibold text-sky-400 mb-0.5">REPRO-MENDOZA — Provincia</p>
                <p className="text-sm font-medium text-white/80 leading-snug">Registro Provincial de Cannabis Medicinal</p>
                <p className="text-xs text-white/35 mt-1.5">Res. Ministerial 151/2026 · Mendoza</p>
              </div>
            </div>

            {/* ARICCAME */}
            <div className="bg-white/[0.03] border border-white/[0.07] rounded-2xl p-5 flex gap-4">
              <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center shrink-0 mt-0.5">
                <Leaf className="w-5 h-5 text-teal-400" />
              </div>
              <div>
                <p className="text-xs font-semibold text-teal-400 mb-0.5">ARICCAME — Nación</p>
                <p className="text-sm font-medium text-white/80 leading-snug">Licencias industrial, agrícola y de propagación de cannabis</p>
                <p className="text-xs text-white/35 mt-1.5">Resols. 2025-25, 2025-42 y 2026-201</p>
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────
export default function Home() {
  const { user, isLoadingAuth } = useAuth();
  const navigate = useNavigate();
  const [patient, setPatient] = useState(null);
  const [profileChecked, setProfileChecked] = useState(false);

  useEffect(() => {
    if (!user?.email) return;
    resolveProfileRoute(user.email, user.id)
      .then(async (route) => {
        if (route && route !== createPageUrl("Home")) {
          navigate(route);
          return;
        }
        // User is a patient → load by id (patients table has no created_at, filter would fail)
        // If no patient profile exists → leave patient=null so the GE landing shows (no forced Onboarding)
        try {
          const p = await entities.Patient.get(user.id);
          // purgado (stub) o con datos → mostrar; vacío sin purgar → landing
          if (p.server_purged || p.full_name || p.email) setPatient(p);
        } catch {
          // not a patient → GE landing fallback
        }
      })
      .catch(() => {})
      .finally(() => setProfileChecked(true));
  }, [user?.email]);

  // Global loading
  if (isLoadingAuth || (user && !profileChecked)) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-[#082518]">
        <div className="w-8 h-8 border-2 border-amber-500/30 border-t-amber-500 rounded-full animate-spin" />
      </div>
    );
  }

  // Not logged in → show GE landing
  if (!user) {
    return <GELanding navigate={navigate} />;
  }

  // Patient dashboard
  if (patient) {
    // Expediente purgado del servidor → custodia local (Etapa 3)
    if (isServerPurged(patient)) {
      return <CustodiaOfflineScreen name={patient.full_name} />;
    }
    if (patient.status && patient.status !== 'active') {
      return <PatientStatusScreen patient={patient} />;
    }
    return <PatientDashboard patient={patient} />;
  }

  // Logged in but no patient profile → show GE landing (register/login options)
  // instead of forcing the generic CannArgentina Onboarding
  return <GELanding navigate={navigate} />;
}
