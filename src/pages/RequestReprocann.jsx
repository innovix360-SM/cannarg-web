import React, { useState, useEffect } from "react";
import { uploadFile } from "@/lib/uploadFile";
import { auth } from "@/api/authClient";

import { useQuery, useMutation } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { entities } from "@/api/entities";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Building2, Wallet, Image as ImageIcon, Loader2 } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

export default function RequestReprocann() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [params] = useSearchParams();
  const preselectedDoctorId = params.get("doctor_id");

  const [user, setUser] = useState(null);
  const [patient, setPatient] = useState(null);
  const [doctorId, setDoctorId] = useState(preselectedDoctorId || "");
  const [paymentMethod, setPaymentMethod] = useState("ars");
  const [patientNotes, setPatientNotes] = useState("");
  const [paymentProofUrl, setPaymentProofUrl] = useState("");
  const [usdtTxHash, setUsdtTxHash] = useState("");
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    auth.me().then(async (u) => {
      setUser(u);
      const patients = await entities.Patient.filter({ email: u.email });
      if (patients[0]) setPatient(patients[0]);
    }).catch(() => navigate("/"));
  }, []);

  const { data: doctors = [] } = useQuery({
    queryKey: ["doctors", "verified"],
    queryFn: () => entities.Doctor.filter({ is_verified: true }),
  });

  const { data: configs = [] } = useQuery({
    queryKey: ["appConfig"],
    queryFn: () => entities.AppConfig.list(),
  });

  const cfg = (key) => configs.find((c) => c.key === key)?.value || "";
  const priceArs = Number(cfg("consultation_price_ars")) || 0;
  const priceUsdt = Number(cfg("consultation_price_usdt")) || 0;
  const walletAddress = cfg("usdt_wallet_address");
  const selectedDoctor = doctors.find((d) => d.id === doctorId);

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await uploadFile(file);
      setPaymentProofUrl(file_url);
      toast({ title: "Comprobante subido", variant: "success" });
    } catch (err) {
      toast({ title: "Error al subir", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const createMutation = useMutation({
    mutationFn: async () => {
      const amount = paymentMethod === "ars" ? priceArs : priceUsdt;
      return entities.ReprocannRequest.create({
        patient_id: patient.id,
        patient_name: patient.full_name,
        doctor_id: doctorId,
        doctor_name: selectedDoctor?.full_name || "",
        status: "pending_payment",
        payment_method: paymentMethod,
        amount,
        payment_proof_url: paymentMethod === "ars" ? paymentProofUrl : usdtTxHash,
        patient_notes: patientNotes,
      });
    },
    onSuccess: () => {
      toast({ title: "Solicitud enviada", variant: "success" });
      navigate("/MyRequests");
    },
    onError: () => toast({ title: "Error al crear la solicitud", variant: "destructive" }),
  });

  const handleSubmit = () => {
    if (!patient) return toast({ title: "Completa tu perfil de paciente primero", variant: "destructive" });
    if (!doctorId) return toast({ title: "Elegí un médico", variant: "destructive" });
    if (paymentMethod === "ars" && !paymentProofUrl) return toast({ title: "Subí el comprobante de pago", variant: "destructive" });
    if (paymentMethod === "usdt" && !usdtTxHash) return toast({ title: "Ingresá el hash de la transacción USDT", variant: "destructive" });
    createMutation.mutate();
  };

  if (!user) {
    return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-stone-400" /></div>;
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-sm text-stone-500 hover:text-stone-900">
        <ArrowLeft className="w-4 h-4" /> Volver
      </button>

      <div>
        <h1 className="text-2xl font-bold text-stone-900">Solicitud de consulta REPROCANN</h1>
        <p className="text-stone-500 text-sm mt-1">Completá los datos para iniciar el trámite</p>
      </div>

      {/* Médico */}
      <div className="bg-white rounded-2xl border border-stone-100 p-5 space-y-3">
        <p className="text-sm font-semibold text-stone-700">Médico</p>
        {selectedDoctor ? (
          <div className="flex items-center gap-3 p-3 bg-emerald-50 rounded-xl border border-emerald-100">
            <div className="w-10 h-10 rounded-xl bg-emerald-200 flex items-center justify-center text-emerald-700 font-bold">
              {selectedDoctor.full_name?.[0]}
            </div>
            <div>
              <p className="font-medium text-stone-900">{selectedDoctor.full_name}</p>
              <p className="text-xs text-stone-500">{selectedDoctor.specialty} · Mat. {selectedDoctor.matricula}</p>
            </div>
          </div>
        ) : (
          <select value={doctorId} onChange={(e) => setDoctorId(e.target.value)} className="w-full h-11 rounded-xl border border-stone-200 bg-white px-3 text-sm">
            <option value="">Seleccioná un médico</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>{d.full_name} — {d.specialty}</option>
            ))}
          </select>
        )}
      </div>

      {/* Precios */}
      <div className="bg-white rounded-2xl border border-stone-100 p-5 space-y-3">
        <p className="text-sm font-semibold text-stone-700">Método de pago</p>
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => setPaymentMethod("ars")}
            className={`p-4 rounded-xl border-2 text-left transition-all ${paymentMethod === "ars" ? "border-emerald-500 bg-emerald-50" : "border-stone-200 bg-white"}`}
          >
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-emerald-600" />
              <span className="font-medium text-sm">Transferencia ARS</span>
            </div>
            <p className="text-xl font-bold mt-1 text-stone-900">${priceArs.toLocaleString("es-AR")}</p>
          </button>
          <button
            onClick={() => setPaymentMethod("usdt")}
            className={`p-4 rounded-xl border-2 text-left transition-all ${paymentMethod === "usdt" ? "border-emerald-500 bg-emerald-50" : "border-stone-200 bg-white"}`}
          >
            <div className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-emerald-600" />
              <span className="font-medium text-sm">USDT</span>
            </div>
            <p className="text-xl font-bold mt-1 text-stone-900">${priceUsdt} USDT</p>
          </button>
        </div>

        {paymentMethod === "ars" ? (
          <div className="space-y-3 pt-2">
            <p className="text-xs text-stone-500">Realizá la transferencia y subí el comprobante:</p>
            <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-stone-200 rounded-xl cursor-pointer hover:border-emerald-400 bg-stone-50">
              {uploading ? (
                <Loader2 className="w-6 h-6 animate-spin text-stone-400" />
              ) : paymentProofUrl ? (
                <div className="flex items-center gap-2 text-emerald-600">
                  <ImageIcon className="w-5 h-5" />
                  <span className="text-sm font-medium">Comprobante cargado</span>
                </div>
              ) : (
                <div className="text-center text-stone-400">
                  <ImageIcon className="w-6 h-6 mx-auto mb-1" />
                  <span className="text-xs">Subir comprobante</span>
                </div>
              )}
              <input type="file" accept="image/*" className="hidden" onChange={handleUpload} disabled={uploading} />
            </label>
          </div>
        ) : (
          <div className="space-y-3 pt-2">
            <p className="text-xs text-stone-500">Enviá USDT a la siguiente dirección:</p>
            <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 break-all font-mono text-xs">
              {walletAddress || "Wallet no configurada"}
            </div>
            <div>
              <label className="text-xs font-medium text-stone-600">Hash de transacción USDT</label>
              <Input
                value={usdtTxHash}
                onChange={(e) => setUsdtTxHash(e.target.value)}
                placeholder="0x..."
                className="mt-1 font-mono text-xs"
              />
            </div>
          </div>
        )}
      </div>

      {/* Motivo */}
      <div className="bg-white rounded-2xl border border-stone-100 p-5 space-y-2">
        <label className="text-sm font-semibold text-stone-700">Motivo de consulta</label>
        <Textarea
          value={patientNotes}
          onChange={(e) => setPatientNotes(e.target.value)}
          placeholder="Describí brevemente tu condición médica y motivo de la consulta..."
          className="min-h-24"
        />
      </div>

      <Button
        onClick={handleSubmit}
        disabled={createMutation.isPending}
        className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-base font-semibold"
      >
        {createMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Enviar solicitud"}
      </Button>
    </div>
  );
}
