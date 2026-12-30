import React, { useState, useEffect } from "react";

import { entities } from "@/api/entities";
import { isRecordLocked } from "@/lib/recordLock";
import { isServerPurged } from "@/lib/serverPurged";
import CustodiaOfflineScreen from "@/components/CustodiaOfflineScreen";
import { useAuth } from "@/lib/AuthContext";
import { auth } from "@/api/authClient";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import {
  User, Shield, Star, Save, Loader2, CheckCircle, AlertCircle, Trash2,
  FileText, Clock, CheckCircle2, ChevronRight, Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import DocumentUpload from "../components/profile/DocumentUpload";

export default function Profile() {
  const [user, setUser] = useState(null);
  const [patient, setPatient] = useState(null);
  const [isNew, setIsNew] = useState(false);
  const [form, setForm] = useState({
    full_name: "",
    dni_number: "",
    dni_front_photo: "",
    dni_back_photo: "",
    reprocann_credential: "",
    reprocann_number: "",
    phone: "",
    email: "",
    province: "",
    city: "",
    date_of_birth: "",
    medical_condition: "",
    profile_photo: "",
    ong_domicilio: "",
  });

  useEffect(() => {
    auth.me().then(async (u) => {
      setUser(u);
      try {
        const p = await entities.Patient.get(u.id);
        // row exists but may be empty (trigger-created) — treat as new if no key data
        if (!p.full_name && !p.email) {
          setIsNew(true);
          setForm((f) => ({ ...f, full_name: u.full_name || "", email: u.email || "" }));
          setPatient(p); // keep the row reference for update
        } else {
          setPatient(p);
          setForm((prev) => ({ ...prev, ...p }));
        }
      } catch {
        setIsNew(true);
        setForm((f) => ({ ...f, full_name: u.full_name || "", email: u.email || "" }));
      }
    }).catch(() => {});
  }, []);

  const { data: contracts = [] } = useQuery({
    queryKey: ["patient-contracts-profile", patient?.id],
    queryFn: () => entities.Contract.filter({ patient_id: patient.id }),
    enabled: !!patient?.id,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (isNew && !patient) {
        const created = await entities.Patient.create({ ...form, points: 0, is_verified: false });
        setPatient(created);
      } else {
        await entities.Patient.update(patient.id, { ...form, points: patient?.points ?? 0, is_verified: patient?.is_verified ?? false });
      }
      setIsNew(false);
    },
    onSuccess: () => toast.success("Perfil guardado correctamente"),
  });

  const updateField = (field, value) => setForm({ ...form, [field]: value });

  const handleDeleteAccount = async () => {
    if (patient) {
      await entities.Patient.delete(patient.id);
    }
    auth.logout();
    toast.success("Cuenta eliminada");
  };

  const docsComplete = form.dni_front_photo && form.dni_back_photo && form.reprocann_credential;
  // Lock based on what's SAVED in DB (patient state), not form state
  const docLocked = !!(patient?.dni_front_photo && patient?.dni_back_photo);
  const credLocked = !!patient?.reprocann_credential;
  const locked = isRecordLocked(patient); // registro firmado → solo lectura (enforced en RLS)

  // Expediente purgado del servidor → custodia local (Etapa 3)
  if (isServerPurged(patient)) {
    return <CustodiaOfflineScreen name={patient.full_name} />;
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Mi Perfil</h1>
          <p className="text-stone-500 text-sm mt-1">Datos personales y documentación</p>
        </div>
        {patient && (() => {
          const STATUS_BADGE = {
            active:            { cls: "bg-emerald-100 text-emerald-700", Icon: CheckCircle,  label: "Activo" },
            pending_approval:  { cls: "bg-amber-100 text-amber-700",    Icon: AlertCircle,  label: "Pendiente de alta" },
            pending_reprocann: { cls: "bg-blue-100 text-blue-700",      Icon: AlertCircle,  label: "Pendiente REPROCANN" },
            rejected:          { cls: "bg-red-100 text-red-700",        Icon: AlertCircle,  label: "Rechazado" },
          };
          const cfg = STATUS_BADGE[patient.status] ?? (patient.is_verified ? STATUS_BADGE.active : STATUS_BADGE.pending_approval);
          return (
            <Badge className={`${cfg.cls} border-0 gap-1.5 text-sm px-3 py-1.5`}>
              <cfg.Icon className="w-3.5 h-3.5" />
              {cfg.label}
            </Badge>
          );
        })()}
      </div>

      {/* Aviso de registro bloqueado por firma */}
      {locked && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <p className="text-sm text-amber-800">
            Tu registro quedó <strong>bloqueado por firma</strong>. Para corregir algún dato, pedí a Gran Espíritu que lo reabra.
          </p>
        </div>
      )}

      {/* Número de afiliado */}
      {patient?.affiliate_number && (
        <div className="bg-[#0a2f17] rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-amber-400/70">Número de afiliado</p>
            <p className="text-2xl font-bold font-mono text-amber-300 mt-0.5">{patient.affiliate_number}</p>
          </div>
          <div className="text-amber-400/40 text-xs text-right">
            <p>Tu número de</p>
            <p>referencia</p>
          </div>
        </div>
      )}

      {/* Points banner */}
      {patient && (
        <div className="bg-gradient-to-r from-emerald-600 to-green-600 rounded-2xl p-5 text-white flex items-center gap-4">
          <div className="w-14 h-14 bg-white/15 backdrop-blur-sm rounded-xl flex items-center justify-center">
            <Star className="w-7 h-7 text-amber-300" />
          </div>
          <div>
            <p className="text-3xl font-bold">{patient.points || 0} puntos</p>
            <p className="text-sm text-emerald-200">Acumulados por tus compras</p>
          </div>
        </div>
      )}

      {/* Personal Info */}
      <div className="bg-white rounded-2xl border border-stone-200/60 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-stone-100">
          <User className="w-5 h-5 text-emerald-600" />
          <h2 className="font-semibold text-stone-900">Información Personal</h2>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-stone-700">Nombre Completo *</label>
            <Input value={form.full_name} onChange={(e) => updateField("full_name", e.target.value)} className="rounded-xl" />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-stone-700">DNI *</label>
            <Input value={form.dni_number} onChange={(e) => updateField("dni_number", e.target.value)} className="rounded-xl" />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-stone-700">Fecha de Nacimiento</label>
            <Input type="date" value={form.date_of_birth} onChange={(e) => updateField("date_of_birth", e.target.value)} className="rounded-xl" />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-stone-700">Teléfono</label>
            <Input value={form.phone} onChange={(e) => updateField("phone", e.target.value)} className="rounded-xl" />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-stone-700">Email</label>
            <Input value={form.email} onChange={(e) => updateField("email", e.target.value)} className="rounded-xl" />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-stone-700">ID Trámite</label>
            <Input value={form.reprocann_number} onChange={(e) => updateField("reprocann_number", e.target.value)} className="rounded-xl" placeholder="Ej: 12345678" />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-stone-700">Provincia</label>
            <Input value={form.province} onChange={(e) => updateField("province", e.target.value)} className="rounded-xl" />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-stone-700">Ciudad</label>
            <Input value={form.city} onChange={(e) => updateField("city", e.target.value)} className="rounded-xl" />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-sm font-medium text-stone-700">Domicilio fijo de la ONG (donde se cultivará)</label>
            <Input
              value={form.ong_domicilio}
              onChange={(e) => updateField("ong_domicilio", e.target.value)}
              className="rounded-xl"
              placeholder="Ej: Av. San Martín 1234, Godoy Cruz, Mendoza"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-sm font-medium text-stone-700">Condición Médica</label>
          <Textarea
            value={form.medical_condition}
            onChange={(e) => updateField("medical_condition", e.target.value)}
            className="rounded-xl"
            placeholder="Describí brevemente tu condición médica"
          />
        </div>
      </div>

      {/* Documentation */}
      <div className="bg-white rounded-2xl border border-stone-200/60 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-stone-100">
          <Shield className="w-5 h-5 text-emerald-600" />
          <h2 className="font-semibold text-stone-900">Documentación</h2>
          {docsComplete && (
            <Badge className="bg-emerald-100 text-emerald-700 border-0 ml-auto">Completa</Badge>
          )}
        </div>

        {(docLocked || credLocked) && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200">
            <Lock className="w-4 h-4 text-amber-600 shrink-0" />
            <p className="text-sm text-amber-700">Los documentos guardados no pueden modificarse. Contactá a la ONG si necesitás actualizarlos.</p>
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-6">
          <DocumentUpload
            label="DNI - Frente"
            currentUrl={form.dni_front_photo}
            onUpload={(url) => updateField("dni_front_photo", url)}
            locked={docLocked}
          />
          <DocumentUpload
            label="DNI - Dorso"
            currentUrl={form.dni_back_photo}
            onUpload={(url) => updateField("dni_back_photo", url)}
            locked={docLocked}
          />
        </div>
        <DocumentUpload
          label="Credencial REPROCANN"
          currentUrl={form.reprocann_credential}
          onUpload={(url) => updateField("reprocann_credential", url)}
          locked={credLocked}
        />
      </div>

      {/* Contratos */}
      {!isNew && (
        <div className="bg-white rounded-2xl border border-stone-200/60 p-6 sm:p-8 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-4 border-b border-stone-100">
            <div className="flex items-center gap-3">
              <FileText className="w-5 h-5 text-emerald-600" />
              <h2 className="font-semibold text-stone-900">Contratos</h2>
            </div>
            <Link
              to={createPageUrl("PatientDocumentos")}
              className="flex items-center gap-1 text-xs text-emerald-700 font-medium hover:underline"
            >
              Ir a firmar <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {[
            { type: "formulario_incorporacion", label: "Formulario de Incorporación" },
            { type: "cesion_derechos",          label: "Cesión de Derechos de Cultivo" },
            { type: "consentimiento_bilateral", label: "Consentimiento Bilateral" },
          ].map(({ type, label }) => {
            const c = contracts.find((x) => x.type === type);
            const signed    = c?.status === "signed";
            const pending   = c?.status === "pending_countersign";
            return (
              <div key={type} className="flex items-center justify-between gap-3 py-2 border-b border-stone-50 last:border-0">
                <span className="text-sm text-stone-700">{label}</span>
                {signed   && <span className="flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2.5 py-0.5"><CheckCircle2 className="w-3.5 h-3.5" />Firmado</span>}
                {pending  && <span className="flex items-center gap-1 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2.5 py-0.5"><Clock className="w-3.5 h-3.5" />Pendiente firma médica</span>}
                {!c       && <span className="text-xs font-medium text-stone-400 bg-stone-100 rounded-full px-2.5 py-0.5">Sin firmar</span>}
              </div>
            );
          })}
        </div>
      )}

      {/* Save */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" className="rounded-xl gap-2 border-red-200 text-red-500 hover:bg-red-50 select-none">
              <Trash2 className="w-4 h-4" />
              Eliminar Cuenta
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>¿Eliminar tu cuenta?</AlertDialogTitle>
              <AlertDialogDescription>
                Esta acción es irreversible. Se eliminarán todos tus datos de paciente y se cerrará tu sesión.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="rounded-xl">Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeleteAccount}
                className="bg-red-500 hover:bg-red-600 rounded-xl"
              >
                Sí, eliminar
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <Button
          onClick={() => saveMutation.mutate()}
          disabled={saveMutation.isPending || !form.full_name || !form.dni_number || locked}
          className="bg-emerald-600 hover:bg-emerald-700 rounded-xl px-8 gap-2 h-12 select-none"
          size="lg"
        >
          {saveMutation.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          {isNew ? "Crear Perfil" : "Guardar Cambios"}
        </Button>
      </div>
    </div>
  );
}