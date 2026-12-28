import React, { useState, useEffect, useCallback } from "react";
import { entities } from "@/api/entities";
import { auth } from "@/api/authClient";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  FileText, Shield, Users, Key, Download, Upload, CheckCircle2,
  Clock, AlertTriangle, Loader2, ChevronDown, ChevronUp, Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import {
  generateKeyPair, downloadPrivateKey, importPrivateKey, readJsonFile, truncateHash,
} from "@/lib/reprocannCrypto";
import {
  signPatientDocument,
  buildFormularioText, buildCesionText, buildConsentimientoBilateralText,
} from "@/lib/contracts";

// ── ONG picker ────────────────────────────────────────────────────────────────
function OngPicker({ value, onChange }) {
  const { data: ongs = [], isLoading } = useQuery({
    queryKey: ["ongs-enabled"],
    queryFn: () => entities.Dispensary.filter({ type: "ong", is_enabled: true }),
  });
  if (isLoading) return <div className="flex justify-center py-4"><Loader2 className="w-5 h-5 animate-spin text-stone-400" /></div>;
  if (!ongs.length) return <p className="text-sm text-amber-600 bg-amber-50 border border-amber-200 rounded-xl p-3">No hay ONGs habilitadas aún.</p>;
  return (
    <div className="grid sm:grid-cols-2 gap-2">
      {ongs.map((o) => {
        const sel = value?.id === o.id;
        return (
          <button key={o.id} type="button" onClick={() => onChange(o)}
            className={`text-left rounded-xl border-2 p-3 transition-all text-sm ${sel ? "bg-emerald-50 border-emerald-400" : "bg-white border-stone-200 hover:border-stone-300"}`}
          >
            <p className="font-semibold text-stone-900 truncate">{o.name}</p>
            <p className="text-xs text-stone-500">{[o.city, o.province].filter(Boolean).join(", ") || "—"}</p>
          </button>
        );
      })}
    </div>
  );
}

// ── Document card ─────────────────────────────────────────────────────────────
const DOC_META = {
  formulario_incorporacion: {
    icon: FileText,
    label: "Formulario de Incorporación",
    color: "blue",
    description: "Declaración formal de incorporación a la ONG con tus datos personales y de cultivo.",
    getText: buildFormularioText,
  },
  cesion_derechos: {
    icon: Shield,
    label: "Cesión de Derechos de Cultivo",
    color: "amber",
    description: "Cesión de los metros cuadrados autorizados en tu credencial para cultivo colectivo.",
    getText: buildCesionText,
  },
  consentimiento_bilateral: {
    icon: Users,
    label: "Consentimiento Bilateral",
    color: "violet",
    description: "Consentimiento informado compartido entre vos, el médico y la ONG.",
    getText: buildConsentimientoBilateralText,
  },
};

const COLOR = {
  blue:   { bg: "bg-blue-50",   border: "border-blue-200",   icon: "text-blue-600",   btn: "bg-blue-600 hover:bg-blue-700" },
  amber:  { bg: "bg-amber-50",  border: "border-amber-200",  icon: "text-amber-600",  btn: "bg-amber-600 hover:bg-amber-700" },
  violet: { bg: "bg-violet-50", border: "border-violet-200", icon: "text-violet-600", btn: "bg-violet-600 hover:bg-violet-700" },
};

function DocCard({ type, patient, ong, contract, privateKey, publicKey, onSigned, disabled }) {
  const [expanded, setExpanded] = useState(false);
  const [signing, setSigning] = useState(false);
  const { toast } = useToast();
  const qc = useQueryClient();

  const meta = DOC_META[type];
  const c = COLOR[meta.color];
  const Icon = meta.icon;

  const docText = patient && ong ? meta.getText({ patient, ong }) : "";

  const isSigned = !!contract;
  const isPendingCountersign = contract?.status === "pending_countersign";
  const isFullySigned = contract?.status === "signed";

  const handleSign = async () => {
    if (!privateKey) return;
    setSigning(true);
    try {
      const payload = await signPatientDocument({ contractType: type, patient, ong, privateKeyJwk: privateKey });
      await entities.Contract.create(payload);
      qc.invalidateQueries({ queryKey: ["patient-contracts"] });
      toast({ title: "Documento firmado", description: `Hash: ${truncateHash(payload.document_hash)}` });
      onSigned?.();
    } catch (err) {
      toast({ title: "Error al firmar", description: err.message, variant: "destructive" });
    } finally {
      setSigning(false);
    }
  };

  return (
    <div className={`rounded-2xl border-2 ${isSigned ? c.border : "border-stone-200"} bg-white overflow-hidden`}>
      {/* Header */}
      <div className={`p-5 ${isSigned ? c.bg : ""}`}>
        <div className="flex items-start gap-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${isSigned ? "" : "bg-stone-100"} ${isSigned ? c.bg : ""}`}>
            {isFullySigned
              ? <CheckCircle2 className={`w-5 h-5 ${c.icon}`} />
              : isPendingCountersign
                ? <Clock className="w-5 h-5 text-amber-500" />
                : <Icon className={`w-5 h-5 ${isSigned ? c.icon : "text-stone-400"}`} />
            }
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-semibold text-stone-900">{meta.label}</h3>
              {isFullySigned && (
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${c.bg} ${c.icon} border ${c.border}`}>
                  Firmado ✓
                </span>
              )}
              {isPendingCountersign && (
                <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                  Pendiente firma médica
                </span>
              )}
              {!isSigned && (
                <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-stone-100 text-stone-500">
                  Sin firmar
                </span>
              )}
            </div>
            <p className="text-sm text-stone-500 mt-0.5">{meta.description}</p>
          </div>
        </div>

        {/* Hash display if signed */}
        {contract?.document_hash && (
          <div className="mt-3 bg-white/60 rounded-xl px-4 py-2.5 text-xs font-mono text-stone-600 border border-stone-200">
            <span className="text-stone-400 font-sans">SHA-256: </span>
            {truncateHash(contract.document_hash, 16, 12)}
            {contract.countersignature && (
              <div className="mt-1"><span className="text-stone-400 font-sans">Contrafirma médica: </span>✓ {new Date(contract.countersigned_at).toLocaleDateString("es-AR")}</div>
            )}
          </div>
        )}
      </div>

      {/* Document preview (expandable) */}
      {docText && (
        <div className="border-t border-stone-100">
          <button
            onClick={() => setExpanded(!expanded)}
            className="w-full flex items-center justify-between px-5 py-3 text-sm text-stone-500 hover:bg-stone-50 transition-colors"
          >
            <span>Ver texto del documento</span>
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {expanded && (
            <div className="px-5 pb-4">
              <pre className="text-xs text-stone-600 whitespace-pre-wrap font-sans leading-relaxed bg-stone-50 rounded-xl p-4 max-h-64 overflow-y-auto border border-stone-100">
                {docText}
              </pre>
            </div>
          )}
        </div>
      )}

      {/* Sign action */}
      {!isSigned && (
        <div className="border-t border-stone-100 px-5 py-4 bg-stone-50/50">
          <Button
            onClick={handleSign}
            disabled={signing || !privateKey || !ong || disabled}
            className={`w-full text-white ${c.btn}`}
            size="sm"
          >
            {signing
              ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Firmando…</>
              : !privateKey
                ? <><Lock className="w-4 h-4 mr-2" />Cargá tu clave privada primero</>
                : !ong
                  ? "Seleccioná una ONG primero"
                  : "Firmar documento"}
          </Button>
        </div>
      )}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function PatientDocumentos() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const GE_ID = "f923eaa6-9a6e-4487-b275-c6df9266409d";

  const [user, setUser] = useState(null);
  const [patient, setPatient] = useState(null);
  const [ong, setOng] = useState(null);
  const [privateKey, setPrivateKey] = useState(null); // JWK object in memory
  const [generatingKeys, setGeneratingKeys] = useState(false);
  const [signedCount, setSignedCount] = useState(0);

  useEffect(() => {
    auth.me().then(async (u) => {
      setUser(u);
      try {
        const p = await entities.Patient.get(u.id);
        setPatient(p);
      } catch {
        // no patient row yet
      }
    }).catch(() => {});
    // Pre-select Gran Espíritu
    entities.Dispensary.get(GE_ID).then(setOng).catch(() => {});
  }, []);

  const { data: contracts = [] } = useQuery({
    queryKey: ["patient-contracts", patient?.id, signedCount],
    queryFn: () => patient ? entities.Contract.filter({ patient_id: patient.id }) : [],
    enabled: !!patient,
  });

  const getContract = (type) => contracts.find((c) => c.type === type);

  // ── Key management ──────────────────────────────────────────────────────────
  const handleGenerateKeys = async () => {
    setGeneratingKeys(true);
    try {
      const { publicKeyJwk, privateKeyJwk } = await generateKeyPair();
      await entities.Patient.update(patient.id, { public_key: publicKeyJwk });
      setPatient((p) => ({ ...p, public_key: publicKeyJwk }));
      setPrivateKey(privateKeyJwk);
      downloadPrivateKey(privateKeyJwk, `clave_privada_${patient.full_name?.replace(/\s+/g, "_")}.json`);
      toast({
        title: "Claves generadas y guardadas",
        description: "Tu clave privada se descargó. Guardala en un lugar seguro.",
      });
    } catch (err) {
      toast({ title: "Error al generar claves", description: err.message, variant: "destructive" });
    } finally {
      setGeneratingKeys(false);
    }
  };

  const handleLoadKey = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const jwk = await readJsonFile(file);
      await importPrivateKey(jwk); // validate it loads
      setPrivateKey(jwk);
      toast({ title: "Clave privada cargada", description: "Podés firmar documentos en esta sesión." });
    } catch {
      toast({ title: "Archivo inválido", description: "El archivo no es una clave privada válida.", variant: "destructive" });
    }
    e.target.value = "";
  };

  if (!user || !patient) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="w-6 h-6 animate-spin text-stone-400" />
      </div>
    );
  }

  const hasPublicKey = !!patient.public_key;
  const allSigned = ["formulario_incorporacion", "cesion_derechos", "consentimiento_bilateral"]
    .every((t) => !!getContract(t));

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Mis Documentos</h1>
        <p className="text-stone-500 text-sm mt-1">Firmá con tu clave privada los contratos requeridos por la ONG.</p>
      </div>

      {/* ── ONG selection ── */}
      <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
        <h2 className="text-sm font-semibold text-stone-700">ONG seleccionada</h2>
        {ong ? (
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-semibold text-stone-900">{ong.name}</p>
              <p className="text-xs text-stone-500">{[ong.city, ong.province].filter(Boolean).join(", ")}</p>
            </div>
            <button onClick={() => setOng(null)} className="text-xs text-stone-400 hover:text-stone-700 underline">cambiar</button>
          </div>
        ) : (
          <OngPicker value={ong} onChange={setOng} />
        )}
      </div>

      {/* ── Key management ── */}
      <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Key className="w-5 h-5 text-stone-500" />
          <h2 className="text-sm font-semibold text-stone-700">Clave de firma digital</h2>
          {hasPublicKey && (
            <span className="ml-auto text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Par de claves registrado ✓
            </span>
          )}
        </div>

        {!hasPublicKey ? (
          <div className="space-y-3">
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm text-amber-700 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>Todavía no generaste tu par de claves. Generalas una vez — se descargará tu clave privada.</span>
            </div>
            <Button onClick={handleGenerateKeys} disabled={generatingKeys} className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white">
              {generatingKeys ? <Loader2 className="w-4 h-4 animate-spin" /> : <Key className="w-4 h-4" />}
              Generar par de claves
            </Button>
          </div>
        ) : privateKey ? (
          <div className="flex items-center gap-2 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            Clave privada cargada en esta sesión — podés firmar
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-stone-600">
              Tu par de claves ya fue generado. Cargá tu clave privada (el archivo .json que descargaste) para firmar.
            </p>
            <label className="flex items-center gap-2 cursor-pointer w-fit">
              <div className="flex items-center gap-2 px-4 py-2 bg-stone-800 hover:bg-stone-700 text-white text-sm font-medium rounded-xl transition-colors">
                <Upload className="w-4 h-4" />
                Cargar clave privada
              </div>
              <input type="file" accept=".json" onChange={handleLoadKey} className="hidden" />
            </label>
            <button
              onClick={handleGenerateKeys}
              disabled={generatingKeys}
              className="text-xs text-stone-400 hover:text-stone-700 underline flex items-center gap-1"
            >
              <Download className="w-3 h-3" />
              Regenerar claves (sobreescribe la anterior)
            </button>
          </div>
        )}
      </div>

      {/* ── Documents ── */}
      <div className="space-y-4">
        {["formulario_incorporacion", "cesion_derechos", "consentimiento_bilateral"].map((type) => (
          <DocCard
            key={type}
            type={type}
            patient={patient}
            ong={ong}
            contract={getContract(type)}
            privateKey={privateKey}
            publicKey={patient.public_key}
            onSigned={() => setSignedCount((n) => n + 1)}
          />
        ))}
      </div>

      {/* ── Status summary ── */}
      {allSigned && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 flex items-center gap-3">
          <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
          <div>
            <p className="font-semibold text-emerald-800">Documentación completa</p>
            <p className="text-sm text-emerald-700">Los tres documentos están firmados. El médico recibirá el consentimiento bilateral para su contrafirma.</p>
          </div>
        </div>
      )}
    </div>
  );
}
