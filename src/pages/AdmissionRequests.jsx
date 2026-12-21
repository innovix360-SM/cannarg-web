import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { entities } from "@/api/entities";
import { useAuth } from "@/lib/AuthContext";
import { Loader2, ClipboardCheck, ChevronRight, Inbox } from "lucide-react";
import AdmissionStatusBadge from "@/components/reprocann/AdmissionStatusBadge";
import { useNavigate } from "react-router-dom";

const TABS = [
  { key: "pending_assignment", label: "Pendientes" },
  { key: "assigned", label: "Asignadas" },
  { key: "completed", label: "Completadas" },
];

export default function AdmissionRequests() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("pending_assignment");

  useEffect(() => {
    base44.auth.me().then((u) => {
      setUser(u);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ["admissionRequests", "all"],
    queryFn: () => entities.AdmissionRequest.list(),
  });

  if (loading) {
    return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-stone-400" /></div>;
  }

  if (user?.role !== "doctor") {
    return <p className="text-stone-500 text-center py-16">Acceso exclusivo para médicos.</p>;
  }

  const filtered = requests.filter((r) => r.status === activeTab);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Solicitudes de adhesión</h1>
        <p className="text-stone-500 text-sm mt-1">Pacientes sin REPROCANN que requieren evaluación</p>
      </div>

      <div className="flex gap-2">
        {TABS.map((t) => {
          const count = requests.filter((r) => r.status === t.key).length;
          return (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              className={`shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all ${
                activeTab === t.key ? "bg-emerald-600 text-white shadow-sm" : "bg-white border border-stone-200 text-stone-500 hover:bg-stone-50"
              }`}
            >
              {t.label}
              <span className={`text-xs px-1.5 rounded-full ${activeTab === t.key ? "bg-white/20" : "bg-stone-100"}`}>{count}</span>
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-stone-400" /></div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16">
          <Inbox className="w-12 h-12 text-stone-300 mx-auto mb-3" />
          <p className="text-stone-500 font-medium">No hay solicitudes en este estado</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((r) => (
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
                  {r.patient_province ? ` · ${r.patient_city || ""} ${r.patient_province}` : ""}
                  {" · "}{new Date(r.created_date).toLocaleDateString("es-AR", { dateStyle: "medium" })}
                </p>
                {r.medical_condition && (
                  <p className="text-xs text-stone-500 mt-1 line-clamp-1">{r.medical_condition}</p>
                )}
              </div>
              <ChevronRight className="w-5 h-5 text-stone-300 shrink-0" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}