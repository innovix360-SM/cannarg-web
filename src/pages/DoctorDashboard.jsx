import React, { useEffect, useState } from "react";
import { auth } from "@/api/authClient";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { entities } from "@/api/entities";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import { useNavigate } from "react-router-dom";
import {
  Loader2, Calendar, Clock, CheckCircle2, FileText, FileBadge2,
  Stethoscope, DollarSign, ChevronRight, ExternalLink,
  PenLine, Upload, Users, KeyRound, AlertTriangle, ChevronDown, ChevronUp,
} from "lucide-react";
import AdmissionStatusBadge from "@/components/reprocann/AdmissionStatusBadge";
import { truncateHash, importPrivateKey, readJsonFile } from "@/lib/reprocannCrypto";
import { countersignDocument } from "@/lib/contracts";

const TABS = [
  { key: "appointments", label: "Próximas citas", icon: Calendar },
  { key: "in_progress", label: "En curso", icon: Clock },
  { key: "history", label: "Historial", icon: FileText },
  { key: "certificates", label: "Certificados", icon: FileBadge2 },
  { key: "firmar", label: "Firmar documentos", icon: PenLine },
];

// ── Bilateral countersign section ─────────────────────────────────────────────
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
      toast({ title: "Consentimiento contrafirmado", description: `Paciente: ${contract.party_name}` });
    } catch (err) {
      toast({ title: "Error al firmar", description: err.message, variant: "destructive" });
    } finally {
      setSigningId(null);
    }
  };

  if (isLoading) return <div className="flex justify-center py-10"><Loader2 className="w-5 h-5 animate-spin text-stone-400" /></div>;

  return (
    <div className="space-y-5">
      {/* Key loader */}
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
          <p className="text-sm text-emerald-700">Clave activa en esta sesión. Podés contrafirmar consentimientos de pacientes.</p>
        )}
      </div>

      {/* Pending list */}
      <h3 className="text-sm font-semibold text-stone-700">
        Consentimientos pendientes de contrafirma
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
                  <p className="text-xs text-stone-500 font-mono">{truncateHash(c.document_hash, 12, 8)}</p>
                  <p className="text-xs text-stone-400">{new Date(c.signed_at).toLocaleDateString("es-AR", { dateStyle: "long" })}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button onClick={() => setExpanded(expanded === c.id ? null : c.id)} className="p-2 rounded-lg hover:bg-stone-100 transition-colors">
                    {expanded === c.id ? <ChevronUp className="w-4 h-4 text-stone-400" /> : <ChevronDown className="w-4 h-4 text-stone-400" />}
                  </button>
                  <Button
                    size="sm"
                    onClick={() => handleCountersign(c)}
                    disabled={!privateKey || signingId === c.id}
                    className="bg-violet-600 hover:bg-violet-700 text-white"
                  >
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

export default function DoctorDashboard() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [user, setUser] = useState(null);
  const [doctor, setDoctor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("appointments");
  const [priceEdit, setPriceEdit] = useState("");
  const [savingPrice, setSavingPrice] = useState(false);

  useEffect(() => {
    auth.me().then(async (u) => {
      setUser(u);
      const docs = await entities.Doctor.filter({ user_email: u.email });
      if (docs[0]) {
        setDoctor(docs[0]);
        setPriceEdit(docs[0].consultation_price?.toString() || "");
      }
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const { data: admissions = [], isLoading: loadingAdmissions } = useQuery({
    queryKey: ["admissionRequests", "doctor", doctor?.id],
    queryFn: () => doctor ? entities.AdmissionRequest.filter({ doctor_id: doctor.id }, "-created_date") : [],
    enabled: !!doctor,
  });

  const { data: certificates = [], isLoading: loadingCerts } = useQuery({
    queryKey: ["reprocannCertificates", "doctor", doctor?.id],
    queryFn: () => doctor ? entities.ReprocannCertificate.filter({ doctor_id: doctor.id }, "-created_date") : [],
    enabled: !!doctor,
  });

  const updatePriceMutation = useMutation({
    mutationFn: async () => entities.Doctor.update(doctor.id, { consultation_price: Number(priceEdit) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admissionRequests", "doctor"] });
      setDoctor((d) => ({ ...d, consultation_price: Number(priceEdit) }));
      toast({ title: "Precio actualizado", variant: "success" });
      setSavingPrice(false);
    },
    onError: () => {
      toast({ title: "Error al actualizar", variant: "destructive" });
      setSavingPrice(false);
    },
  });

  if (loading) {
    return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-stone-400" /></div>;
  }

  if (!doctor) {
    return (
      <div className="text-center py-16 space-y-3">
        <Stethoscope className="w-12 h-12 text-stone-300 mx-auto" />
        <p className="text-stone-500 font-medium">Aún no tenés tu perfil médico</p>
        <button onClick={() => navigate("/DoctorProfile")} className="text-emerald-600 font-medium hover:underline">
          Crear mi perfil médico
        </button>
      </div>
    );
  }

  const now = new Date();
  const upcomingAppointments = admissions
    .filter((r) => r.appointment_date && new Date(r.appointment_date) >= now && r.status === "assigned")
    .sort((a, b) => new Date(a.appointment_date) - new Date(b.appointment_date));

  const inProgress = admissions.filter(
    (r) => ["pending_assignment", "assigned", "documentation_uploaded", "signed"].includes(r.status)
  );

  const history = admissions.filter(
    (r) => ["completed", "rejected"].includes(r.status)
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-stone-900">Hola, Dr/a. {doctor.full_name?.split(" ")[0]}</h1>
          <p className="text-stone-500 text-sm mt-0.5">{doctor.specialty || "Médico"} · Mat. {doctor.matricula}</p>
        </div>
        {doctor.is_verified ? (
          <span className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5" /> Verificado
          </span>
        ) : (
          <span className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="w-3.5 h-3.5" /> En revisión
          </span>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatBox icon={Calendar} value={upcomingAppointments.length} label="Próximas citas" color="from-blue-400 to-indigo-500" />
        <StatBox icon={Clock} value={inProgress.length} label="En curso" color="from-amber-400 to-orange-500" />
        <StatBox icon={CheckCircle2} value={history.filter((r) => r.status === "completed").length} label="Completados" color="from-emerald-400 to-green-500" />
        <StatBox icon={FileBadge2} value={certificates.length} label="Certificados" color="from-purple-400 to-violet-500" />
      </div>

      {/* Consultation price */}
      <div className="bg-white rounded-2xl border border-stone-100 p-5 flex items-center gap-4">
        <div className="w-11 h-11 bg-emerald-50 rounded-xl flex items-center justify-center shrink-0">
          <DollarSign className="w-5 h-5 text-emerald-600" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-stone-900">Precio de consulta</p>
          <p className="text-xs text-stone-400">Valor en pesos argentinos (ARS)</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-stone-400 text-sm">$</span>
          <Input
            type="number"
            value={priceEdit}
            onChange={(e) => setPriceEdit(e.target.value)}
            className="w-28 text-right"
            placeholder="0"
          />
          <Button
            size="sm"
            onClick={() => { setSavingPrice(true); updatePriceMutation.mutate(); }}
            disabled={savingPrice || priceEdit === (doctor.consultation_price?.toString() || "")}
            className="rounded-lg bg-emerald-600 hover:bg-emerald-700"
          >
            {savingPrice ? <Loader2 className="w-4 h-4 animate-spin" /> : "Guardar"}
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => {
          const Icon = t.icon;
          const count = t.key === "appointments" ? upcomingAppointments.length
            : t.key === "in_progress" ? inProgress.length
            : t.key === "history" ? history.length
            : t.key === "firmar" ? "→"
            : certificates.length;
          return (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              className={`shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all ${
                activeTab === t.key ? "bg-emerald-600 text-white shadow-sm" : "bg-white border border-stone-200 text-stone-500 hover:bg-stone-50"
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
              <span className={`text-xs px-1.5 rounded-full ${activeTab === t.key ? "bg-white/20" : "bg-stone-100"}`}>{count}</span>
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      {activeTab === "appointments" && (
        <AdmissionList
          items={upcomingAppointments}
          loading={loadingAdmissions}
          emptyIcon={Calendar}
          emptyText="No tenés citas próximas"
          showAppointment
          navigate={navigate}
        />
      )}
      {activeTab === "in_progress" && (
        <AdmissionList
          items={inProgress}
          loading={loadingAdmissions}
          emptyIcon={Clock}
          emptyText="No hay trámites en curso"
          showAppointment
          navigate={navigate}
        />
      )}
      {activeTab === "history" && (
        <AdmissionList
          items={history}
          loading={loadingAdmissions}
          emptyIcon={FileText}
          emptyText="No hay trámites en el historial"
          navigate={navigate}
        />
      )}
      {activeTab === "certificates" && (
        <CertificateList items={certificates} loading={loadingCerts} />
      )}
      {activeTab === "firmar" && (
        <FirmarTab doctor={doctor} />
      )}
    </div>
  );
}

function StatBox({ icon: Icon, value, label, color }) {
  return (
    <div className="bg-white rounded-2xl border border-stone-100 p-4">
      <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center mb-2`}>
        <Icon className="w-4 h-4 text-white" />
      </div>
      <p className="text-2xl font-bold text-stone-900">{value}</p>
      <p className="text-xs text-stone-400">{label}</p>
    </div>
  );
}

function AdmissionList({ items, loading, emptyIcon: EmptyIcon, emptyText, showAppointment, navigate }) {
  if (loading) {
    return <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-stone-400" /></div>;
  }
  if (items.length === 0) {
    return (
      <div className="text-center py-12">
        <EmptyIcon className="w-10 h-10 text-stone-300 mx-auto mb-3" />
        <p className="text-stone-500 font-medium">{emptyText}</p>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {items.map((r) => (
        <button
          key={r.id}
          onClick={() => navigate(`/AdmissionReview?request_id=${r.id}`)}
          className="w-full bg-white rounded-2xl border border-stone-100 p-4 flex items-center justify-between hover:shadow-md transition-shadow text-left"
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="font-semibold text-stone-900 truncate">{r.patient_name}</p>
              <AdmissionStatusBadge status={r.status} />
            </div>
            <p className="text-xs text-stone-400 mt-1">
              DNI: {r.patient_dni || "—"}
              {" · "}{new Date(r.created_date).toLocaleDateString("es-AR", { dateStyle: "medium" })}
            </p>
            {showAppointment && r.appointment_date && (
              <p className="text-xs text-blue-600 mt-0.5 flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                {new Date(r.appointment_date).toLocaleString("es-AR", { dateStyle: "long", timeStyle: "short" })}
              </p>
            )}
            {r.medical_condition && (
              <p className="text-xs text-stone-500 mt-0.5 line-clamp-1">{r.medical_condition}</p>
            )}
          </div>
          <ChevronRight className="w-5 h-5 text-stone-300 shrink-0" />
        </button>
      ))}
    </div>
  );
}

function CertificateList({ items, loading }) {
  if (loading) {
    return <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-stone-400" /></div>;
  }
  if (items.length === 0) {
    return (
      <div className="text-center py-12">
        <FileBadge2 className="w-10 h-10 text-stone-300 mx-auto mb-3" />
        <p className="text-stone-500 font-medium">No emitiste certificados todavía</p>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {items.map((c) => (
        <div key={c.id} className="bg-white rounded-2xl border border-stone-100 p-4 space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold text-stone-900 truncate">{c.patient_name}</p>
              <p className="text-xs text-stone-400">
                {c.issued_at ? new Date(c.issued_at).toLocaleDateString("es-AR", { dateStyle: "medium" }) : "—"}
              </p>
            </div>
            <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
          </div>
          {c.document_hash && (
            <div>
              <p className="text-[10px] uppercase tracking-wider text-stone-400">Hash del documento</p>
              <p className="font-mono text-xs text-stone-700 break-all">{truncateHash(c.document_hash, 20, 16)}</p>
            </div>
          )}
          {c.solana_tx_id && (
            <a
              href={`https://solscan.io/tx/${c.solana_tx_id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
            >
              <ExternalLink className="w-3 h-3" /> Ver en Solana: {truncateHash(c.solana_tx_id, 8, 6)}
            </a>
          )}
          {c.certificate_url && (
            <a
              href={c.certificate_url}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-full text-center text-sm text-emerald-600 font-medium hover:underline mt-1"
            >
              Descargar certificado
            </a>
          )}
        </div>
      ))}
    </div>
  );
}
