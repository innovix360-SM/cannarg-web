import React, { useEffect, useState } from "react";
import { uploadFile } from "@/lib/uploadFile";
import { auth } from "@/api/authClient";
import { supabase } from "@/api/supabaseClient";

import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { entities } from "@/api/entities";
import { isRecordLocked } from "@/lib/recordLock";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, BadgeCheck, Clock, KeyRound, Download, AlertTriangle, Save, CalendarDays } from "lucide-react";
import { PROVINCES, SPECIALTIES } from "@/lib/reprocannStatus";
import { generateKeyPair, downloadPrivateKey } from "@/lib/reprocannCrypto";
import { signContract } from "@/lib/contracts";
import { saveProfileType } from "@/lib/profileRouting";
import { useToast } from "@/components/ui/use-toast";
import OngContractStep from "@/components/reprocann/OngContractStep";
import DoctorCredentialsSection from "@/components/doctor/DoctorCredentialsSection";
import DocumentUpload from "@/components/profile/DocumentUpload";
import { isServerPurged } from "@/lib/serverPurged";
import CustodiaOfflineScreen from "@/components/CustodiaOfflineScreen";

const DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const SLOT_OPTIONS = [15, 20, 30, 45, 60];
const DEFAULT_DAY = { active: false, start_time: '09:00', end_time: '18:00', slot_duration_min: 30 };

function AgendaEditor({ doctorAuthId }) {
  const { toast } = useToast();
  const [agenda, setAgenda] = useState(DAYS.map(() => ({ ...DEFAULT_DAY })));
  const [dbIds, setDbIds] = useState(Array(7).fill(null));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase.from('doctor_schedules').select('*').eq('doctor_id', doctorAuthId).then(({ data }) => {
      if (data?.length) {
        const next = DAYS.map((_, i) => ({ ...DEFAULT_DAY }));
        const ids = Array(7).fill(null);
        data.forEach(r => {
          next[r.day_of_week] = { active: r.active, start_time: r.start_time?.slice(0,5) ?? '09:00', end_time: r.end_time?.slice(0,5) ?? '18:00', slot_duration_min: r.slot_duration_min ?? 30 };
          ids[r.day_of_week] = r.id;
        });
        setAgenda(next);
        setDbIds(ids);
      }
      setLoading(false);
    });
  }, [doctorAuthId]);

  const update = (i, patch) => setAgenda(prev => prev.map((d, idx) => idx === i ? { ...d, ...patch } : d));

  const handleSave = async () => {
    setSaving(true);
    try {
      for (let i = 0; i < 7; i++) {
        const d = agenda[i];
        const payload = { doctor_id: doctorAuthId, day_of_week: i, active: d.active, start_time: d.start_time, end_time: d.end_time, slot_duration_min: d.slot_duration_min };
        if (dbIds[i]) {
          await supabase.from('doctor_schedules').update(payload).eq('id', dbIds[i]);
        } else if (d.active) {
          const { data } = await supabase.from('doctor_schedules').insert(payload).select('id').single();
          if (data?.id) setDbIds(prev => prev.map((id, idx) => idx === i ? data.id : id));
        }
      }
      toast({ title: 'Agenda guardada' });
    } catch {
      toast({ title: 'Error al guardar agenda', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin text-stone-400" /></div>;

  return (
    <div className="bg-white rounded-2xl border border-stone-100 p-5 space-y-4">
      <div className="flex items-center gap-2">
        <CalendarDays className="w-5 h-5 text-emerald-600" />
        <p className="text-sm font-semibold text-stone-700">Mi Agenda de turnos</p>
      </div>
      <div className="space-y-2">
        {DAYS.map((day, i) => (
          <div key={i} className={`rounded-xl border p-3 transition-colors ${agenda[i].active ? 'border-emerald-200 bg-emerald-50/50' : 'border-stone-100 bg-stone-50/50'}`}>
            <div className="flex items-center gap-3 flex-wrap">
              <label className="flex items-center gap-2 cursor-pointer select-none w-14">
                <input type="checkbox" className="accent-emerald-600 w-4 h-4" checked={agenda[i].active} onChange={e => update(i, { active: e.target.checked })} />
                <span className="text-sm font-medium text-stone-700">{day}</span>
              </label>
              {agenda[i].active && (
                <>
                  <div className="flex items-center gap-1.5 text-xs text-stone-500">
                    <span>De</span>
                    <input type="time" value={agenda[i].start_time} onChange={e => update(i, { start_time: e.target.value })} className="border border-stone-200 rounded-lg px-2 py-1 text-xs text-stone-700 bg-white" />
                    <span>a</span>
                    <input type="time" value={agenda[i].end_time} onChange={e => update(i, { end_time: e.target.value })} className="border border-stone-200 rounded-lg px-2 py-1 text-xs text-stone-700 bg-white" />
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-stone-500">
                    <span>Turno</span>
                    <select value={agenda[i].slot_duration_min} onChange={e => update(i, { slot_duration_min: Number(e.target.value) })} className="border border-stone-200 rounded-lg px-2 py-1 text-xs text-stone-700 bg-white">
                      {SLOT_OPTIONS.map(o => <option key={o} value={o}>{o} min</option>)}
                    </select>
                  </div>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
      <Button onClick={handleSave} disabled={saving} size="sm" className="bg-emerald-600 hover:bg-emerald-700 gap-1.5">
        {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
        Guardar agenda
      </Button>
    </div>
  );
}

export default function DoctorProfile() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const { user: authUser, isLoadingAuth } = useAuth();
  const [user, setUser] = useState(null);
  const [doctor, setDoctor] = useState(null);
  const [isNew, setIsNew] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [privateKeyExported, setPrivateKeyExported] = useState(false);
  const [selectedOng, setSelectedOng] = useState(null);
  const [contractAccepted, setContractAccepted] = useState(false);

  const [password, setPassword] = useState("");
  const [form, setForm] = useState({
    full_name: "",
    matricula: "",
    specialty: "",
    province: "",
    city: "",
    bio: "",
    phone: "",
    email: "",
    photo_url: "",
    consultation_price: "",
    degree_url: "",
    specialty_diploma_url: "",
    dni_front_photo: "",
    dni_back_photo: "",
  });

  useEffect(() => {
    if (isLoadingAuth) return; // wait for AuthContext

    const resolveUser = async () => {
      // 1. AuthContext (already validated against server)
      if (authUser?.id) return { id: authUser.id, email: authUser.email, full_name: authUser.full_name };
      // 2. getSession (local read, works while token still fresh)
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) return { id: session.user.id, email: session.user.email, full_name: session.user.user_metadata?.full_name ?? null };
      // 3. getUser (server round-trip, refreshes token)
      const { data: { user: sbUser } } = await supabase.auth.getUser();
      if (sbUser) return { id: sbUser.id, email: sbUser.email, full_name: sbUser.user_metadata?.full_name ?? null };
      return null;
    };

    resolveUser().then(async (u) => {
      if (!u) { setIsNew(true); setLoading(false); return; }
      setUser(u);

      try {
        const doc = await entities.Doctor.get(u.id);
        setDoctor(doc);
        setForm({
          full_name: doc.full_name || u.full_name || "",
          matricula: doc.matricula || "",
          specialty: doc.specialty || "",
          province: doc.province || "",
          city: doc.city || "",
          bio: doc.bio || "",
          phone: doc.phone || "",
          email: doc.email || u.email,
          photo_url: doc.photo_url || "",
          consultation_price: doc.consultation_price || "",
          degree_url: doc.degree_url || "",
          specialty_diploma_url: doc.specialty_diploma_url || "",
          dni_front_photo: doc.dni_front_photo || "",
          dni_back_photo: doc.dni_back_photo || "",
        });
        setIsNew(!doc.public_key);
      } catch {
        setForm((f) => ({ ...f, full_name: u.full_name || "", email: u.email }));
        setIsNew(true);
      }
      setLoading(false);
    }).catch(() => { setIsNew(true); setLoading(false); });
  }, [isLoadingAuth, authUser?.id]);

  const handleUploadPhoto = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const { file_url } = await uploadFile(file);
      setForm((f) => ({ ...f, photo_url: file_url }));
    } catch {
      toast({ title: "Error al subir la foto", variant: "destructive" });
    }
  };

  const handleSave = async () => {
    if (!form.full_name || !form.matricula || !form.email) {
      return toast({ title: "Completá nombre, matrícula y email", variant: "destructive" });
    }
    if (isNew && (!form.degree_url || !form.specialty_diploma_url)) {
      return toast({ title: "Subí tu título y tu diploma de especialidad", variant: "destructive" });
    }
    if (isNew && (!selectedOng || !contractAccepted)) {
      return toast({ title: "Aceptá el contrato con la ONG", variant: "destructive" });
    }
    setSaving(true);
    try {
      let currentUser = user;

      // Si no hay sesión y es alta nueva → registrar cuenta primero
      if (!currentUser && isNew) {
        if (!password || password.length < 6) {
          setSaving(false);
          return toast({ title: "Ingresá una contraseña de al menos 6 caracteres", variant: "destructive" });
        }
        const { data: signUpData, error: signUpErr } = await supabase.auth.signUp({
          email: form.email,
          password,
          options: { data: { full_name: form.full_name } },
        });
        if (signUpErr) {
          setSaving(false);
          return toast({ title: `Error al crear cuenta: ${signUpErr.message}`, variant: "destructive" });
        }
        const newUser = signUpData.user ?? signUpData.session?.user;
        if (!newUser) {
          setSaving(false);
          return toast({ title: "Revisá tu email para confirmar la cuenta y volvé a intentar.", variant: "default" });
        }
        currentUser = { id: newUser.id, email: newUser.email, full_name: newUser.user_metadata?.full_name ?? form.full_name };
        setUser(currentUser);
      }

      if (!currentUser) {
        setSaving(false);
        return toast({ title: "Sesión no encontrada. Recargá la página.", variant: "destructive" });
      }

      // Sanitizar: precio vacío → null; mapear specialty → especialidad (columna legacy)
      const cleanForm = {
        ...form,
        consultation_price:
          form.consultation_price === "" || form.consultation_price === undefined
            ? null
            : Number(form.consultation_price),
        especialidad: form.specialty || null,
      };

      if (!isNew) {
        // Existing complete profile → just update
        await entities.Doctor.update(doctor.id, cleanForm);
        toast({ title: "Perfil actualizado", variant: "success" });
      } else {
        // New profile setup
        const { publicKeyJwk, privateKeyJwk } = await generateKeyPair();
        const partyId = doctor?.id ?? currentUser.id;

        // 1. Sign + INSERT contract first — if this fails, doctor row stays unchanged
        const contract = await signContract({
          contractType: "doctor_ong",
          party: { id: partyId, ...cleanForm },
          ong: selectedOng,
          privateKeyJwk,
          publicKeyJwk,
        });
        await entities.Contract.create(contract);

        // 2. Contract saved — now update/create doctor row with public_key
        const payload = {
          ...cleanForm,
          public_key: publicKeyJwk,
          user_email: currentUser.email,
          is_verified: false,
          record_locked: true, // firma completa → bloquear (enforced server-side por RLS)
        };
        let savedDoctor;
        if (doctor) {
          await entities.Doctor.update(doctor.id, payload);
          savedDoctor = { ...doctor, ...payload };
        } else {
          savedDoctor = await entities.Doctor.create({ ...payload, id: currentUser.id });
        }

        // 3. Finalise
        await saveProfileType("medico");
        setDoctor(savedDoctor);
        setIsNew(false);
        downloadPrivateKey(privateKeyJwk);
        setPrivateKeyExported(true);
        toast({ title: "Perfil creado y contrato firmado con la ONG", variant: "success" });
        setTimeout(() => navigate(createPageUrl("DoctorDashboard")), 2500);
      }
    } catch (err) {
      console.error("handleSave error:", err);
      toast({ title: `Error: ${err?.message || err?.toString() || "desconocido"}`, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-stone-400" /></div>;
  }

  // Expediente purgado del servidor → custodia local (Etapa 3)
  if (isServerPurged(doctor)) {
    return <CustodiaOfflineScreen name={doctor.full_name} />;
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Mi perfil médico</h1>
        <p className="text-stone-500 text-sm mt-1">Datos profesionales para emitir certificados REPROCANN</p>
      </div>

      {/* Número de afiliado */}
      {doctor?.affiliate_number && (
        <div className="bg-[#0a2f17] rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-amber-400/70">Número de afiliado</p>
            <p className="text-2xl font-bold font-mono text-amber-300 mt-0.5">{doctor.affiliate_number}</p>
          </div>
          <div className="text-amber-400/40 text-xs text-right">
            <p>Tu número de</p>
            <p>referencia</p>
          </div>
        </div>
      )}

      {/* Aviso de registro bloqueado por firma */}
      {isRecordLocked(doctor) && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <p className="text-sm text-amber-800">
            Tu perfil quedó <strong>bloqueado por firma</strong>. Para corregir algún dato, pedí a Gran Espíritu que lo reabra.
          </p>
        </div>
      )}

      {/* Estado verificación */}
      {doctor && (
        <div className={`rounded-xl p-4 flex items-center gap-3 ${doctor.is_verified ? "bg-emerald-50 border border-emerald-200" : "bg-amber-50 border border-amber-200"}`}>
          {doctor.is_verified ? (
            <BadgeCheck className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <Clock className="w-5 h-5 text-amber-600 shrink-0" />
          )}
          <p className={`text-sm font-medium ${doctor.is_verified ? "text-emerald-700" : "text-amber-700"}`}>
            {doctor.is_verified ? "Perfil verificado" : "Pendiente de verificación por el administrador"}
          </p>
        </div>
      )}

      {/* Foto */}
      <div className="bg-white rounded-2xl border border-stone-100 p-5 space-y-3">
        <p className="text-sm font-semibold text-stone-700">Foto de perfil</p>
        <div className="flex items-center gap-4">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-emerald-100 to-green-200 flex items-center justify-center overflow-hidden shrink-0">
            {form.photo_url ? (
              <img src={form.photo_url} alt="perfil" className="w-full h-full object-cover" />
            ) : (
              <span className="text-2xl font-bold text-emerald-700">{form.full_name?.[0] || "?"}</span>
            )}
          </div>
          <label className="cursor-pointer text-sm text-emerald-600 font-medium hover:underline">
            Cambiar foto
            <input type="file" accept="image/*" className="hidden" onChange={handleUploadPhoto} />
          </label>
        </div>
      </div>

      {/* Datos */}
      <div className="bg-white rounded-2xl border border-stone-100 p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-stone-600">Nombre completo *</label>
            <Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="mt-1" />
          </div>
          <div>
            <label className="text-xs font-medium text-stone-600">Matrícula *</label>
            <Input value={form.matricula} onChange={(e) => setForm({ ...form, matricula: e.target.value })} className="mt-1" />
          </div>
          <div>
            <label className="text-xs font-medium text-stone-600">Especialidad</label>
            <select value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} className="w-full h-10 mt-1 rounded-md border border-stone-200 bg-white px-3 text-sm">
              <option value="">Seleccionar</option>
              {SPECIALTIES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-stone-600">Email *</label>
            <Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1" />
          </div>
          {/* Contraseña — solo para alta nueva sin sesión */}
          {isNew && !user && (
            <div className="sm:col-span-2">
              <label className="text-xs font-medium text-stone-600">Contraseña * <span className="text-stone-400 font-normal">(para tu cuenta)</span></label>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1" placeholder="Mínimo 6 caracteres" />
              <p className="text-xs text-stone-400 mt-1">Esta será tu contraseña para ingresar al sistema luego del alta.</p>
            </div>
          )}
          <div>
            <label className="text-xs font-medium text-stone-600">Provincia</label>
            <select value={form.province} onChange={(e) => setForm({ ...form, province: e.target.value })} className="w-full h-10 mt-1 rounded-md border border-stone-200 bg-white px-3 text-sm">
              <option value="">Seleccionar</option>
              {PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-stone-600">Ciudad</label>
            <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="mt-1" />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-medium text-stone-600">Teléfono</label>
            <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1" />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-medium text-stone-600">Precio de consulta (ARS)</label>
            <Input type="number" value={form.consultation_price} onChange={(e) => setForm({ ...form, consultation_price: Number(e.target.value) })} className="mt-1" placeholder="Ej: 15000" />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-medium text-stone-600">Bio / descripción</label>
            <Textarea value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} className="mt-1 min-h-20" placeholder="Breve descripción profesional..." />
          </div>
        </div>
      </div>

      {/* DNI */}
      <div className="bg-white rounded-2xl border border-stone-100 p-5 space-y-4">
        <p className="text-sm font-semibold text-stone-700">Documento Nacional de Identidad (DNI)</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <DocumentUpload
            label="DNI Frente"
            currentUrl={form.dni_front_photo}
            onUpload={(url) => setForm((f) => ({ ...f, dni_front_photo: url }))}
          />
          <DocumentUpload
            label="DNI Dorso"
            currentUrl={form.dni_back_photo}
            onUpload={(url) => setForm((f) => ({ ...f, dni_back_photo: url }))}
          />
        </div>
      </div>

      {/* Título y diploma de especialidad */}
      <DoctorCredentialsSection
        degreeUrl={form.degree_url}
        diplomaUrl={form.specialty_diploma_url}
        onDegreeChange={(url) => setForm((f) => ({ ...f, degree_url: url }))}
        onDiplomaChange={(url) => setForm((f) => ({ ...f, specialty_diploma_url: url }))}
        verified={doctor?.credentials_verified}
      />

      {/* Contrato de vinculación con la ONG (solo en alta) */}
      {isNew && (
        <OngContractStep
          contractType="doctor_ong"
          party={form}
          ong={selectedOng}
          onOngChange={setSelectedOng}
          accepted={contractAccepted}
          onAcceptedChange={setContractAccepted}
        />
      )}

      {/* Sección firma digital (solo en alta) */}
      {isNew && (
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-blue-600 shrink-0" />
            <p className="font-semibold text-blue-900">Firma digital</p>
          </div>
          <p className="text-sm text-blue-800">
            Al guardar por primera vez, se generará un par de claves criptográficas en tu navegador (ECDSA P-256).
            La clave pública se guardará en el sistema y la <strong>privada se descargará como archivo</strong>.
          </p>
          <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl p-3">
            <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
            <p className="text-xs text-amber-800">
              Guardá tu clave privada en un lugar seguro. Si la perdés, <strong>no podrás firmar certificados</strong> y deberás generar un nuevo par de claves.
            </p>
          </div>
        </div>
      )}

      {privateKeyExported && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center gap-3">
          <Download className="w-5 h-5 text-emerald-600" />
          <p className="text-sm text-emerald-800">Se descargó tu clave privada. Conservala en un lugar seguro.</p>
        </div>
      )}

      <Button onClick={handleSave} disabled={saving || isRecordLocked(doctor)} className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-base font-semibold">
        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
        {isNew ? "Crear perfil" : "Guardar cambios"}
      </Button>

      {/* Agenda de turnos — solo para médicos ya registrados */}
      {!isNew && <AgendaEditor doctorAuthId={user?.id} />}
    </div>
  );
}
