import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { entities } from "@/api/entities";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { Leaf, User, Building2, ArrowRight, Loader2, Check, FileText, LogIn, Shield, FileCheck, ChevronDown, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import DocumentUpload from "../components/profile/DocumentUpload";
import AltaInstructivo from "../components/reprocann/AltaInstructivo";
import { resolveProfileRoute, saveProfileType } from "@/lib/profileRouting";
import { auth } from "@/api/authClient";
import { buildFormularioText, buildCesionText, buildConsentimientoBilateralText, signPatientDocument } from "@/lib/contracts";
import { generateKeyPair, downloadPrivateKey } from "@/lib/reprocannCrypto";

const PROVINCES = [
  "Buenos Aires", "CABA", "Córdoba", "Santa Fe", "Mendoza", "Tucumán",
  "Entre Ríos", "Salta", "Misiones", "Chaco", "Corrientes", "Santiago del Estero",
  "San Juan", "Jujuy", "Río Negro", "Neuquén", "Formosa", "Chubut",
  "San Luis", "Catamarca", "La Rioja", "La Pampa", "Santa Cruz", "Tierra del Fuego"
];

const MEDICAL_CONDITIONS = [
  "Dolor crónico",
  "Psicopatología",
  "Nutrición",
  "Presión ocular",
  "Paciente oncológico",
  "Otro",
];

// programa: 'reprocann' | 'mendocann' | 'libre' | null
const PROGRAMA_LABEL = {
  reprocann: "REPROCANN",
  mendocann: "REPRO-MENDOZA · Res. 151/2026",
  libre: "Sin programa",
  alta_reprocann: "Alta REPROCANN",
  alta_mendocann: "Alta REPRO-MENDOZA · Res. 151/2026",
};

export default function Onboarding() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const programa = searchParams.get("programa"); // 'reprocann' | 'mendocann' | 'libre' | null
  const { user } = useAuth();
  // If programa is set, skip the choose step and go directly to patient form.
  // programa === "alta" opens the location step (Mendoza vs resto del país).
  const [step, setStep] = useState(programa === "alta" ? "ubicacion" : programa ? "patient" : "choose"); // "choose" | "ubicacion" | "patient" | "contratos" | "ong" | "success"
  const [saving, setSaving] = useState(false);
  const [affiliateNumber, setAffiliateNumber] = useState(null);
  const [loggingIn, setLoggingIn] = useState(false);
  const [contractsAccepted, setContractsAccepted] = useState({ formulario: false, cesion: false, consentimiento: false });
  const [contractsExpanded, setContractsExpanded] = useState({ formulario: false, cesion: false, consentimiento: false });

  const [patientForm, setPatientForm] = useState({
    full_name: "", dni_number: "", phone: "", email: "",
    password: "", confirmPw: "",
    province: (programa === "mendocann" || programa === "alta_mendocann") ? "Mendoza" : "", city: "",
    domicilio_real: "",
    date_of_birth: "", medical_condition: "",
    cobertura_salud: "",
    dni_front_photo: "", dni_back_photo: "",
    reprocann_credential: "", reprocann_credential_back: "", reprocann_number: "",
    mendocann_number: "", mendocann_credential: "", mendocann_credential_back: "",
    codigo_vinculacion: "",
    // Las variantes de alta se guardan como su programa real (no "alta_*").
    programa: programa === "alta_reprocann" ? "reprocann"
            : programa === "alta_mendocann" ? "mendocann"
            : (programa || "libre"),
    ong_domicilio: "SEDE N°1 GRAN ESPIRITU AC",
    membership_tier: null,
  });
  const [signupError, setSignupError] = useState("");
  const [generatedKeys, setGeneratedKeys] = useState(null); // { publicKeyJwk, privateKeyJwk }

  const [ongForm, setOngForm] = useState({
    name: "", description: "", address: "", province: "", city: "",
    phone: "", email: "",
    director_medico: "",
    responsable_tecnico: "",
    domicilios_cultivo: 1,
    products_available: [],
    estatuto_url: "",
    dni_autoridad_url: "",
    solicitud_reprocann_url: "",
    constancia_arca_url: "",
  });

  useEffect(() => {
    if (!user?.email) return;
    setPatientForm((f) => ({ ...f, full_name: user.full_name || "", email: user.email || "" }));
    setOngForm((f) => ({ ...f, email: user.email || "" }));
    resolveProfileRoute(user.email, user.id).then((route) => { if (route) navigate(route); }).catch(() => {});
  }, [user?.email]);

  const toggleProduct = (p) => {
    setOngForm((f) => ({
      ...f,
      products_available: f.products_available.includes(p)
        ? f.products_available.filter((x) => x !== p)
        : [...f.products_available, p],
    }));
  };

  const handleNextToContratos = async () => {
    setSignupError("");
    // Validate before doing anything
    if (!user) {
      if (!patientForm.email) { setSignupError("Ingresá tu email."); return; }
      if (patientForm.password.length < 6) { setSignupError("La contraseña debe tener al menos 6 caracteres."); return; }
      if (patientForm.password !== patientForm.confirmPw) { setSignupError("Las contraseñas no coinciden."); return; }
    }
    setSaving(true);
    try {
      // 1. Create auth account (if new user)
      if (!user) {
        await auth.register(patientForm.email, patientForm.password, patientForm.full_name);
      }
      // 2. Generate ECDSA key pair — private key auto-downloaded
      const keys = await generateKeyPair();
      setGeneratedKeys(keys);
      downloadPrivateKey(keys.privateKeyJwk, `clave_privada_gran_espiritu.json`);
      setStep("contratos");
    } catch (err) {
      const msg = err.message || "";
      if (msg.includes("already registered") || msg.includes("already been registered") || msg.includes("User already registered")) {
        setSignupError("Ya existe una cuenta con ese email. Usá 'Ya tengo cuenta' para ingresar.");
      } else {
        setSignupError(err.message || "Error al crear la cuenta. Intentá de nuevo.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSavePatient = async () => {
    setSaving(true);
    try {
      const { province, password, confirmPw, ...patientRest } = patientForm;
      try {
        await entities.Patient.create({
          ...patientRest,
          id: user.id,
          provincia: province,
          points: 0,
          is_verified: false,
          status: 'pending_approval',
          ...(generatedKeys ? { public_key: generatedKeys.publicKeyJwk } : {}),
        });
      } catch (createErr) {
        // If the row was inserted but SELECT was blocked by RLS, verify the row exists
        const { data: existing } = await supabase.from('patients').select('id').eq('id', user.id).maybeSingle();
        if (!existing) throw createErr;
        // Row exists — INSERT succeeded, SELECT was just blocked; continue
      }
      await saveProfileType("paciente");

      // Sign and persist contracts
      const GE_ONG = { name: "Asociación Civil Gran Espíritu", id: "f923eaa6-9a6e-4487-b275-c6df9266409d" };
      const patientId = user.id;
      const patientData = {
        ...patientForm,
        id: patientId,
        public_key: generatedKeys?.publicKeyJwk || null,
      };

      let contractPayloads;
      if (generatedKeys) {
        // Cryptographically signed: SHA-256 hash + ECDSA signature
        contractPayloads = await Promise.all([
          signPatientDocument({ contractType: "formulario_incorporacion", patient: patientData, ong: GE_ONG, privateKeyJwk: generatedKeys.privateKeyJwk }),
          signPatientDocument({ contractType: "cesion_derechos",          patient: patientData, ong: GE_ONG, privateKeyJwk: generatedKeys.privateKeyJwk }),
          signPatientDocument({ contractType: "consentimiento_bilateral", patient: patientData, ong: GE_ONG, privateKeyJwk: generatedKeys.privateKeyJwk }),
        ]);
      } else {
        // Fallback (should not happen — keys are always generated)
        const now = new Date().toISOString();
        contractPayloads = [
          { patient_id: patientId, type: "formulario_incorporacion",  party_name: patientForm.full_name, party_email: patientForm.email || user?.email, ong_name: GE_ONG.name, document_text: buildFormularioText({ patient: patientData, ong: GE_ONG }), signed_at: now, status: "signed" },
          { patient_id: patientId, type: "cesion_derechos",           party_name: patientForm.full_name, party_email: patientForm.email || user?.email, ong_name: GE_ONG.name, document_text: buildCesionText({ patient: patientData, ong: GE_ONG }), signed_at: now, status: "signed" },
          { patient_id: patientId, type: "consentimiento_bilateral",  party_name: patientForm.full_name, party_email: patientForm.email || user?.email, ong_name: GE_ONG.name, document_text: buildConsentimientoBilateralText({ patient: patientData, ong: GE_ONG }), signed_at: now, status: "pending_countersign" },
        ];
      }
      await Promise.all(contractPayloads.map((p) => entities.Contract.create(p)));

      // Firma completa → bloquear el registro (enforced server-side por RLS).
      await entities.Patient.update(patientId, { record_locked: true });

      // El trigger genera el affiliate_number; lo buscamos por id
      const { data: patientRow } = await supabase.from('patients').select('affiliate_number').eq('id', user.id).maybeSingle();
      const num = patientRow?.affiliate_number || null;
      setAffiliateNumber(num);
      setStep("success");
    } catch (err) {
      console.error("Error creando paciente:", err);
      alert("Ocurrió un error al guardar. Por favor intentá de nuevo.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveOng = async () => {
    setSaving(true);
    try {
      await entities.Dispensary.create({ ...ongForm, type: "ong", is_enabled: false });
      await saveProfileType("ong");
      navigate(createPageUrl("Home"));
    } catch (err) {
      console.error("Error registrando ONG:", err);
      alert("Ocurrió un error al guardar. Por favor intentá de nuevo.");
    } finally {
      setSaving(false);
    }
  };

  const handleLogin = async () => {
    if (!user) return;
    setLoggingIn(true);
    try {
      const route = await resolveProfileRoute(user.email, user.id);
      if (route) {
        navigate(route);
      } else {
        alert("No encontramos un perfil asociado a tu cuenta. Elegí un tipo de perfil para registrarte.");
      }
    } finally {
      setLoggingIn(false);
    }
  };

  if (step === "success") {
    const hasReprocann = patientForm.programa === 'reprocann' || patientForm.reprocann_number?.trim();
    return (
      <div className="min-h-screen bg-transparent flex items-center justify-center p-4">
        <div className="w-full max-w-sm text-center space-y-6">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-emerald-500 rounded-full shadow-xl shadow-emerald-500/30">
            <Check className="w-10 h-10 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">¡Registro completado!</h1>
            <p className="text-white/60 mt-1 text-sm">
              {hasReprocann
                ? "Tu solicitud fue enviada. Un administrador de Gran Espíritu revisará tus datos y activará tu cuenta."
                : "Tu cuenta fue creada. Para completar tu adhesión necesitás reservar un turno con un médico de la ONG."}
            </p>
          </div>
          {affiliateNumber && (
            <div className="bg-white border-2 border-emerald-200 rounded-2xl p-6 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-widest text-stone-400 mb-2">Tu número de afiliado</p>
              <p className="text-3xl font-bold font-mono text-emerald-700 tracking-wider">{affiliateNumber}</p>
              <p className="text-xs text-stone-400 mt-3">Tu número de referencia en la ONG. Ingresás al sistema con tu email y contraseña.</p>
            </div>
          )}
          {hasReprocann ? (
            <Button className="w-full h-12" onClick={() => navigate(createPageUrl("Home"))}>
              Ir a mi panel
            </Button>
          ) : (
            <div className="space-y-3">
              <Button className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 gap-2" onClick={() => navigate(createPageUrl("BookDoctor"))}>
                Reservar turno médico
              </Button>
              <button onClick={() => navigate(createPageUrl("Home"))} className="text-sm text-white/40 hover:text-white/70 underline">
                Hacerlo después
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (step === "ubicacion") {
    const goAlta = (variante, prov) => {
      navigate(createPageUrl("Onboarding") + `?programa=${variante}`);
      setPatientForm((f) => ({
        ...f,
        programa: variante === "alta_mendocann" ? "mendocann" : "reprocann",
        province: prov,
      }));
      setStep("patient");
    };
    return (
      <div className="min-h-screen bg-transparent flex items-center justify-center p-4">
        <div className="w-full max-w-xl">
          <div className="text-center mb-10">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-emerald-500 to-green-600 rounded-2xl shadow-xl shadow-emerald-500/25 mb-4">
              <Leaf className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-white">¿Dónde vivís?</h1>
            <p className="text-white/60 mt-2">Según tu provincia iniciamos el trámite que te corresponde.</p>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <button
              onClick={() => goAlta("alta_mendocann", "Mendoza")}
              className="group text-left bg-white rounded-2xl border-2 border-stone-200 p-6 hover:border-violet-400 hover:shadow-lg hover:shadow-violet-500/10 transition-all duration-300"
            >
              <div className="w-14 h-14 bg-violet-50 rounded-xl flex items-center justify-center mb-4 group-hover:bg-violet-100 transition-colors">
                <FileCheck className="w-7 h-7 text-violet-600" />
              </div>
              <h2 className="text-xl font-bold text-stone-900 mb-2">Vivo en Mendoza</h2>
              <p className="text-sm text-stone-500 leading-relaxed">
                Iniciás el alta en <strong>REPRO-MENDOZA</strong>, el programa provincial (Res. 151/2026).
              </p>
              <div className="mt-5 flex items-center gap-1.5 text-sm font-medium text-violet-600">
                Continuar <ArrowRight className="w-4 h-4" />
              </div>
            </button>

            <button
              onClick={() => goAlta("alta_reprocann", "")}
              className="group text-left bg-white rounded-2xl border-2 border-stone-200 p-6 hover:border-amber-400 hover:shadow-lg hover:shadow-amber-500/10 transition-all duration-300"
            >
              <div className="w-14 h-14 bg-amber-50 rounded-xl flex items-center justify-center mb-4 group-hover:bg-amber-100 transition-colors">
                <Shield className="w-7 h-7 text-amber-600" />
              </div>
              <h2 className="text-xl font-bold text-stone-900 mb-2">Vivo en otra provincia</h2>
              <p className="text-sm text-stone-500 leading-relaxed">
                Iniciás el alta en <strong>REPROCANN</strong>, el programa nacional.
              </p>
              <div className="mt-5 flex items-center gap-1.5 text-sm font-medium text-amber-600">
                Continuar <ArrowRight className="w-4 h-4" />
              </div>
            </button>
          </div>

          <div className="text-center mt-8">
            <button onClick={() => setStep("choose")} className="text-sm text-white/40 hover:text-white/70 underline">
              ← Volver
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (step === "choose") {
    return (
      <div className="min-h-screen bg-transparent flex items-center justify-center p-4">
        <div className="w-full max-w-xl">
          {/* Logo */}
          <div className="text-center mb-10">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-emerald-500 to-green-600 rounded-2xl shadow-xl shadow-emerald-500/25 mb-4">
              <Leaf className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-white">Bienvenido a CannArgentina</h1>
            <p className="text-white/60 mt-2">¿Cómo vas a usar la plataforma?</p>
          </div>

          {/* Ya tengo cuenta */}
          <div className="text-center mb-8">
            <button
              onClick={handleLogin}
              disabled={loggingIn}
              className="inline-flex items-center gap-2 px-6 h-11 rounded-xl border-2 border-stone-200 bg-white text-stone-700 font-medium hover:border-emerald-400 hover:text-emerald-700 transition-all duration-200 disabled:opacity-60"
            >
              {loggingIn ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
              Iniciar sesión
            </button>
            <p className="text-xs text-white/40 mt-2">
              ¿Ya tenés cuenta? Te llevamos a tu panel según tu tipo de perfil.
            </p>
          </div>

          {/* Cards */}
          <div className="grid sm:grid-cols-2 gap-4">
            <button
              onClick={() => setStep("ubicacion")}
              className="group text-left bg-white rounded-2xl border-2 border-stone-200 p-6 hover:border-emerald-400 hover:shadow-lg hover:shadow-emerald-500/10 transition-all duration-300"
            >
              <div className="w-14 h-14 bg-emerald-50 rounded-xl flex items-center justify-center mb-4 group-hover:bg-emerald-100 transition-colors">
                <User className="w-7 h-7 text-emerald-600" />
              </div>
              <h2 className="text-xl font-bold text-stone-900 mb-2">Soy Paciente</h2>
              <p className="text-sm text-stone-500 leading-relaxed">
                Accedé a dispensarios habilitados, acumulá puntos y gestioná tu tratamiento.
              </p>
              <div className="mt-5 flex items-center gap-1.5 text-sm font-medium text-emerald-600">
                Crear cuenta <ArrowRight className="w-4 h-4" />
              </div>
            </button>

            <button
              onClick={() => setStep("ong")}
              className="group text-left bg-white rounded-2xl border-2 border-stone-200 p-6 hover:border-blue-400 hover:shadow-lg hover:shadow-blue-500/10 transition-all duration-300"
            >
              <div className="w-14 h-14 bg-blue-50 rounded-xl flex items-center justify-center mb-4 group-hover:bg-blue-100 transition-colors">
                <Building2 className="w-7 h-7 text-blue-600" />
              </div>
              <h2 className="text-xl font-bold text-stone-900 mb-2">Soy ONG / Cultivador</h2>
              <p className="text-sm text-stone-500 leading-relaxed">
                Registrá tu organización y conectate con pacientes que necesitan tu ayuda.
              </p>
              <div className="mt-5 flex items-center gap-1.5 text-sm font-medium text-blue-600">
                Crear cuenta <ArrowRight className="w-4 h-4" />
              </div>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (step === "patient") {
    const isAltaReprocann = programa === "alta_reprocann";
    const isAltaMendocann = programa === "alta_mendocann";
    const isAlta = isAltaReprocann || isAltaMendocann;
    const isMendocann = programa === "mendocann" || isAltaMendocann;
    const isReprocann = programa === "reprocann" || isAltaReprocann;

    return (
      <div className="min-h-screen bg-transparent py-10 px-4">
        <div className="w-full max-w-2xl mx-auto">
          <button
            onClick={() => programa ? navigate(createPageUrl("Home")) : setStep("choose")}
            className="text-sm text-white/50 hover:text-white mb-6 flex items-center gap-1"
          >
            ← Volver
          </button>
          <div className="flex items-center gap-3 mb-8">
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${
              isMendocann ? "bg-violet-50" : isReprocann ? "bg-amber-50" : "bg-emerald-50"
            }`}>
              {isMendocann
                ? <FileCheck className="w-5 h-5 text-violet-600" />
                : isReprocann
                  ? <Shield className="w-5 h-5 text-amber-600" />
                  : <User className="w-5 h-5 text-emerald-600" />
              }
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">Perfil de Paciente</h1>
              {programa && (
                <p className={`text-sm font-medium mt-0.5 ${
                  isMendocann ? "text-violet-300" : isReprocann ? "text-amber-300" : "text-white/60"
                }`}>
                  {PROGRAMA_LABEL[programa]}
                </p>
              )}
              <p className="text-white/60 text-sm">Completá tus datos para comenzar</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-stone-200/60 p-6 sm:p-8 shadow-sm space-y-5">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-stone-700">Nombre completo *</label>
                <Input value={patientForm.full_name} onChange={(e) => setPatientForm({ ...patientForm, full_name: e.target.value })} className="rounded-xl" />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-stone-700">DNI *</label>
                <Input value={patientForm.dni_number} onChange={(e) => setPatientForm({ ...patientForm, dni_number: e.target.value })} className="rounded-xl" placeholder="Ej: 35123456" />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-stone-700">Fecha de nacimiento</label>
                <Input type="date" value={patientForm.date_of_birth} onChange={(e) => setPatientForm({ ...patientForm, date_of_birth: e.target.value })} className="rounded-xl" />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-stone-700">Teléfono</label>
                <Input value={patientForm.phone} onChange={(e) => setPatientForm({ ...patientForm, phone: e.target.value })} className="rounded-xl" />
              </div>
              {/* Program-specific credential field — oculto en modo alta (todavía no tienen credencial) */}
              {isAlta ? null : isMendocann ? (
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-violet-700">N° REPRO-MENDOZA *</label>
                  <Input
                    value={patientForm.mendocann_number}
                    onChange={(e) => setPatientForm({ ...patientForm, mendocann_number: e.target.value })}
                    className="rounded-xl border-violet-200"
                    placeholder="MEN-2026-XXXXX"
                  />
                </div>
              ) : isReprocann ? (
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-sm font-medium text-amber-700">Id de trámite *</label>
                  <Input
                    value={patientForm.reprocann_number}
                    onChange={(e) => setPatientForm({ ...patientForm, reprocann_number: e.target.value })}
                    className="rounded-xl border-amber-200"
                    placeholder="REP-2024-XXXXX"
                  />
                  <p className="text-xs text-stone-500">
                    Lo encontrás al <strong>dorso de tu credencial REPROCANN</strong>, bajo el título "Id trámite":
                  </p>
                  <img
                    src="/reprocann-id-tramite.jpg"
                    alt="Ejemplo: ubicación del Id de trámite al dorso de la credencial REPROCANN"
                    className="w-full max-w-xs rounded-xl border border-amber-200 shadow-sm"
                  />
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-stone-700">Id de trámite (opcional)</label>
                  <Input
                    value={patientForm.reprocann_number}
                    onChange={(e) => setPatientForm({ ...patientForm, reprocann_number: e.target.value })}
                    className="rounded-xl"
                    placeholder="Si lo tenés, ingresalo"
                  />
                </div>
              )}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-stone-700">Provincia</label>
                <Select
                  value={patientForm.province}
                  onValueChange={(v) => setPatientForm({ ...patientForm, province: v })}
                  disabled={isMendocann}
                >
                  <SelectTrigger className="rounded-xl"><SelectValue placeholder="Seleccioná" /></SelectTrigger>
                  <SelectContent>{PROVINCES.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
                </Select>
                {isMendocann && <p className="text-xs text-violet-500 mt-1">Programa exclusivo para Mendoza</p>}
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-sm font-medium text-stone-700">Ciudad</label>
                <Input value={patientForm.city} onChange={(e) => setPatientForm({ ...patientForm, city: e.target.value })} className="rounded-xl" />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-sm font-medium text-stone-700">
                  {isReprocann ? "Domicilio declarado en REPROCANN" : isMendocann ? "Domicilio declarado en REPRO-MENDOZA" : "Domicilio real del paciente"}
                </label>
                <Input
                  value={patientForm.domicilio_real}
                  onChange={(e) => setPatientForm({ ...patientForm, domicilio_real: e.target.value })}
                  placeholder="Ej: Av. San Martín 1234, Godoy Cruz, Mendoza"
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-sm font-medium text-stone-700">Domicilio fijo de la ONG (donde se cultivará)</label>
                <Input
                  value={patientForm.ong_domicilio}
                  readOnly
                  className="rounded-xl bg-stone-50 text-stone-500 cursor-default select-none"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-sm font-medium text-stone-700">Condición médica</label>
                <Select
                  value={patientForm.medical_condition}
                  onValueChange={(v) => setPatientForm({ ...patientForm, medical_condition: v })}
                >
                  <SelectTrigger className="rounded-xl"><SelectValue placeholder="Seleccioná (opcional)" /></SelectTrigger>
                  <SelectContent>{MEDICAL_CONDITIONS.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>


            <div className="border-t border-stone-100 pt-5 space-y-4">
              <p className="text-sm font-semibold text-stone-700">Documentación requerida</p>
              <div className="grid sm:grid-cols-2 gap-4">
                <DocumentUpload label="DNI - Frente" currentUrl={patientForm.dni_front_photo} onUpload={(url) => setPatientForm({ ...patientForm, dni_front_photo: url })} />
                <DocumentUpload label="DNI - Dorso" currentUrl={patientForm.dni_back_photo} onUpload={(url) => setPatientForm({ ...patientForm, dni_back_photo: url })} />
              </div>
              {isAlta ? null : isMendocann ? (
                <div className="grid sm:grid-cols-2 gap-4">
                  <DocumentUpload
                    label="Credencial REPRO-MENDOZA - Frente"
                    currentUrl={patientForm.mendocann_credential}
                    onUpload={(url) => setPatientForm({ ...patientForm, mendocann_credential: url })}
                  />
                  <DocumentUpload
                    label="Credencial REPRO-MENDOZA - Dorso"
                    currentUrl={patientForm.mendocann_credential_back}
                    onUpload={(url) => setPatientForm({ ...patientForm, mendocann_credential_back: url })}
                  />
                </div>
              ) : isReprocann ? (
                <div className="grid sm:grid-cols-2 gap-4">
                  <DocumentUpload
                    label="Credencial REPROCANN - Frente"
                    currentUrl={patientForm.reprocann_credential}
                    onUpload={(url) => setPatientForm({ ...patientForm, reprocann_credential: url })}
                  />
                  <DocumentUpload
                    label="Credencial REPROCANN - Dorso"
                    currentUrl={patientForm.reprocann_credential_back}
                    onUpload={(url) => setPatientForm({ ...patientForm, reprocann_credential_back: url })}
                  />
                </div>
              ) : (
                <DocumentUpload
                  label="Credencial REPROCANN (opcional)"
                  currentUrl={patientForm.reprocann_credential}
                  onUpload={(url) => setPatientForm({ ...patientForm, reprocann_credential: url })}
                />
              )}
            </div>

            {/* Alta: instructivo + código de vinculación */}
            {isAlta && (
              <div className="border-t border-stone-100 pt-5 space-y-4">
                <p className="text-sm font-semibold text-stone-700">Vinculación con la ONG</p>
                <AltaInstructivo platform={isAltaMendocann ? "mendoza_por_mi" : "mi_argentina"} />
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-stone-700">Código de vinculación *</label>
                  <Input
                    value={patientForm.codigo_vinculacion}
                    onChange={(e) => setPatientForm({ ...patientForm, codigo_vinculacion: e.target.value })}
                    placeholder="Pegá acá el código que te dio la plataforma"
                    className="rounded-xl"
                  />
                  <p className="text-xs text-stone-400">
                    Lo obtenés al cargarte como autocultivador en {isAltaMendocann ? "Mendoza por Mí" : "Mi Argentina"} (ver pasos arriba).
                  </p>
                </div>
              </div>
            )}

            {/* Account creation — only shown when not yet authenticated */}
            {!user && (
              <div className="border-t border-stone-100 pt-5 space-y-4">
                <p className="text-sm font-semibold text-stone-700">Creá tu cuenta</p>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5 sm:col-span-2">
                    <label className="text-sm font-medium text-stone-700">Email *</label>
                    <Input
                      type="email"
                      value={patientForm.email}
                      onChange={(e) => setPatientForm({ ...patientForm, email: e.target.value })}
                      placeholder="tu@email.com"
                      className="rounded-xl"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-stone-700">Contraseña *</label>
                    <Input
                      type="password"
                      value={patientForm.password}
                      onChange={(e) => setPatientForm({ ...patientForm, password: e.target.value })}
                      placeholder="Mínimo 6 caracteres"
                      className="rounded-xl"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-stone-700">Confirmar contraseña *</label>
                    <Input
                      type="password"
                      value={patientForm.confirmPw}
                      onChange={(e) => setPatientForm({ ...patientForm, confirmPw: e.target.value })}
                      placeholder="Repetí la contraseña"
                      className="rounded-xl"
                    />
                  </div>
                </div>
                {signupError && (
                  <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">{signupError}</p>
                )}
              </div>
            )}

            <p className="text-xs text-stone-400 text-center">
              A continuación deberás leer y aceptar los contratos de adhesión.
            </p>
            <Button
              onClick={handleNextToContratos}
              disabled={saving || !patientForm.full_name || !patientForm.dni_number || (isAlta && !patientForm.codigo_vinculacion.trim())}
              className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 rounded-xl text-base gap-2"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
              {user ? "Revisar contratos" : "Crear cuenta y revisar contratos"}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (step === "contratos") {
    const GE_ONG = { name: "Asociación Civil Gran Espíritu", id: "f923eaa6-9a6e-4487-b275-c6df9266409d" };
    const allAccepted = contractsAccepted.formulario && contractsAccepted.cesion && contractsAccepted.consentimiento;
    const acceptedCount = Object.values(contractsAccepted).filter(Boolean).length;

    const docs = [
      {
        key: "formulario",
        label: "Formulario de Incorporación",
        text: buildFormularioText({ patient: patientForm, ong: GE_ONG }),
      },
      {
        key: "cesion",
        label: "Cesión de Derechos de Cultivo",
        text: buildCesionText({ patient: patientForm, ong: GE_ONG }),
      },
      {
        key: "consentimiento",
        label: "Consentimiento Informado Bilateral",
        subtitle: "Res. 1780/2025 Anexo III · requiere contrafirma médica",
        text: buildConsentimientoBilateralText({ patient: patientForm, ong: GE_ONG }),
      },
    ];

    return (
      <div className="min-h-screen bg-transparent py-10 px-4">
        <div className="w-full max-w-2xl mx-auto">
          <button
            onClick={() => setStep("patient")}
            className="text-sm text-white/50 hover:text-white mb-6 flex items-center gap-1"
          >
            ← Volver
          </button>

          <div className="flex items-center gap-3 mb-2">
            <div className="w-11 h-11 bg-emerald-50 rounded-xl flex items-center justify-center">
              <FileText className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-stone-900">Contratos de Adhesión</h1>
              <p className="text-stone-500 text-sm">Leé y aceptá cada documento para crear tu cuenta</p>
            </div>
          </div>

          <p className="text-xs text-stone-400 mb-4 ml-14">
            Debés aceptar los 3 documentos. El consentimiento bilateral requerirá también la firma del médico asignado.
          </p>

          {generatedKeys && (
            <div className="mb-6 flex items-start gap-3 bg-emerald-900/30 border border-emerald-500/30 rounded-xl px-4 py-3">
              <span className="text-emerald-400 text-lg leading-none mt-0.5">🔑</span>
              <div>
                <p className="text-sm font-medium text-emerald-300">Firma digital generada</p>
                <p className="text-xs text-emerald-400/70 mt-0.5">
                  Tu clave privada se descargó como <code className="font-mono">clave_privada_gran_espiritu.json</code>. Guardala en un lugar seguro — la necesitarás para firmar documentos futuros. Los contratos se firmarán con hash criptográfico al confirmar.
                </p>
              </div>
            </div>
          )}

          <div className="space-y-4">
            {docs.map(({ key, label, subtitle, text }) => (
              <div
                key={key}
                className={`bg-white rounded-2xl border-2 transition-colors shadow-sm ${
                  contractsAccepted[key] ? "border-emerald-300" : "border-stone-200/60"
                }`}
              >
                <button
                  onClick={() => setContractsExpanded((e) => ({ ...e, [key]: !e[key] }))}
                  className="w-full flex items-center justify-between p-5 text-left"
                >
                  <div>
                    <p className="font-semibold text-stone-900">{label}</p>
                    {subtitle && <p className="text-xs text-stone-400 mt-0.5">{subtitle}</p>}
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {contractsAccepted[key] && <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
                    <ChevronDown
                      className={`w-5 h-5 text-stone-400 transition-transform ${
                        contractsExpanded[key] ? "rotate-180" : ""
                      }`}
                    />
                  </div>
                </button>

                {contractsExpanded[key] && (
                  <div className="px-5 pb-5 space-y-4">
                    <pre className="bg-stone-50 rounded-xl p-4 text-xs text-stone-700 whitespace-pre-wrap font-sans leading-relaxed max-h-72 overflow-y-auto border border-stone-100">
                      {text}
                    </pre>
                    <label className="flex items-center gap-3 cursor-pointer select-none group">
                      <input
                        type="checkbox"
                        checked={contractsAccepted[key]}
                        onChange={(e) =>
                          setContractsAccepted((a) => ({ ...a, [key]: e.target.checked }))
                        }
                        className="w-5 h-5 accent-emerald-600 cursor-pointer"
                      />
                      <span className="text-sm text-stone-700 group-hover:text-stone-900">
                        Leí y acepto este documento
                      </span>
                    </label>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="mt-6 space-y-3">
            {!allAccepted && (
              <p className="text-center text-xs text-stone-400">
                {acceptedCount === 0
                  ? "Expandí cada documento, leélo y tildá la casilla de aceptación"
                  : `${3 - acceptedCount} documento${3 - acceptedCount > 1 ? "s" : ""} restante${3 - acceptedCount > 1 ? "s" : ""}`}
              </p>
            )}
            <Button
              onClick={handleSavePatient}
              disabled={saving || !allAccepted}
              className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 rounded-xl text-base gap-2 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              Crear mi cuenta de Paciente
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (step === "ong") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-stone-50 to-blue-50/30 py-10 px-4">
        <div className="w-full max-w-2xl mx-auto">
          <button onClick={() => setStep("choose")} className="text-sm text-stone-500 hover:text-stone-800 mb-6 flex items-center gap-1">
            ← Volver
          </button>
          <div className="flex items-center gap-3 mb-8">
            <div className="w-11 h-11 bg-blue-50 rounded-xl flex items-center justify-center">
              <Building2 className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-stone-900">Registrar ONG / Cultivador</h1>
              <p className="text-stone-500 text-sm">Tu cuenta quedará pendiente de verificación</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-stone-200/60 p-6 sm:p-8 shadow-sm space-y-5">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-sm font-medium text-stone-700">Nombre de la organización *</label>
                <Input value={ongForm.name} onChange={(e) => setOngForm({ ...ongForm, name: e.target.value })} className="rounded-xl" />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-stone-700">Teléfono</label>
                <Input value={ongForm.phone} onChange={(e) => setOngForm({ ...ongForm, phone: e.target.value })} className="rounded-xl" />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-stone-700">Email de contacto</label>
                <Input value={ongForm.email} onChange={(e) => setOngForm({ ...ongForm, email: e.target.value })} className="rounded-xl" />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-stone-700">Director/a Médico/a</label>
                <Input
                  value={ongForm.director_medico}
                  onChange={(e) => setOngForm({ ...ongForm, director_medico: e.target.value })}
                  className="rounded-xl"
                  placeholder="Nombre completo — se agregará cuando esté disponible"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-stone-700">Responsable Técnico</label>
                <Input
                  value={ongForm.responsable_tecnico}
                  onChange={(e) => setOngForm({ ...ongForm, responsable_tecnico: e.target.value })}
                  className="rounded-xl"
                  placeholder="Nombre completo — se agregará cuando esté disponible"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-stone-700">N° de domicilios de cultivo</label>
                <Select
                  value={String(ongForm.domicilios_cultivo)}
                  onValueChange={(v) => setOngForm({ ...ongForm, domicilios_cultivo: Number(v) })}
                >
                  <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1 domicilio</SelectItem>
                    <SelectItem value="2">2 domicilios</SelectItem>
                    <SelectItem value="3">3 domicilios (máximo legal)</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-stone-400">Res. 1780/2025 permite máximo 3 domicilios de cultivo por ONG.</p>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-stone-700">Provincia</label>
                <Select value={ongForm.province} onValueChange={(v) => setOngForm({ ...ongForm, province: v })}>
                  <SelectTrigger className="rounded-xl"><SelectValue placeholder="Seleccioná" /></SelectTrigger>
                  <SelectContent>{PROVINCES.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-stone-700">Ciudad</label>
                <Input value={ongForm.city} onChange={(e) => setOngForm({ ...ongForm, city: e.target.value })} className="rounded-xl" />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-sm font-medium text-stone-700">Dirección</label>
                <Input value={ongForm.address} onChange={(e) => setOngForm({ ...ongForm, address: e.target.value })} className="rounded-xl" />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-sm font-medium text-stone-700">Descripción</label>
                <Textarea value={ongForm.description} onChange={(e) => setOngForm({ ...ongForm, description: e.target.value })} className="rounded-xl" rows={3} />
              </div>
            </div>

            {/* Products */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-stone-700">Productos que ofrecés</label>
              <div className="flex gap-2 flex-wrap">
                {["flores", "aceite", "comestibles"].map((p) => {
                  const selected = ongForm.products_available.includes(p);
                  return (
                    <button
                      key={p}
                      onClick={() => toggleProduct(p)}
                      className={`px-4 py-2 rounded-xl text-sm font-medium border-2 transition-all ${
                        selected
                          ? "bg-blue-50 border-blue-400 text-blue-700"
                          : "bg-white border-stone-200 text-stone-500 hover:border-stone-300"
                      }`}
                    >
                      {selected && <Check className="w-3.5 h-3.5 inline mr-1" />}
                      {p.charAt(0).toUpperCase() + p.slice(1)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Documentación */}
            <div className="border-t border-stone-100 pt-5 space-y-4">
              <p className="text-sm font-semibold text-stone-700">Documentación requerida</p>
              <p className="text-xs text-stone-400">Adjuntá los documentos escaneados o fotografiados. Son necesarios para la verificación.</p>
              <div className="grid sm:grid-cols-2 gap-4">
                <DocumentUpload
                  label="Estatuto de la organización"
                  currentUrl={ongForm.estatuto_url}
                  onUpload={(url) => setOngForm({ ...ongForm, estatuto_url: url })}
                />
                <DocumentUpload
                  label="DNI Presidente / Secretario"
                  currentUrl={ongForm.dni_autoridad_url}
                  onUpload={(url) => setOngForm({ ...ongForm, dni_autoridad_url: url })}
                />
                <DocumentUpload
                  label="Solicitud de permiso REPROCANN"
                  currentUrl={ongForm.solicitud_reprocann_url}
                  onUpload={(url) => setOngForm({ ...ongForm, solicitud_reprocann_url: url })}
                />
                <DocumentUpload
                  label="Data Fiscal (ARCA / AFIP)"
                  currentUrl={ongForm.constancia_arca_url}
                  onUpload={(url) => setOngForm({ ...ongForm, constancia_arca_url: url })}
                />
              </div>
            </div>

            <div className="bg-amber-50 rounded-xl p-4 text-sm text-amber-700 border border-amber-200">
              ⚠️ Tu cuenta quedará <strong>pendiente de verificación</strong> hasta que un administrador la apruebe.
            </div>

            <Button
              onClick={handleSaveOng}
              disabled={saving || !ongForm.name}
              className="w-full h-12 bg-blue-600 hover:bg-blue-700 rounded-xl text-base gap-2"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              Registrar mi organización
            </Button>
          </div>
        </div>
      </div>
    );
  }
}