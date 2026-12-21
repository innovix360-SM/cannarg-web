import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { entities } from "@/api/entities";
import { useAuth } from "@/lib/AuthContext";
import { Shield, CheckCircle, XCircle, Users, Store, Clock, AlertCircle, Loader2, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

export default function AdminPanel() {
  const [user, setUser] = useState(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [tab, setTab] = useState("patients");
  const queryClient = useQueryClient();

  useEffect(() => {
    base44.auth.me()
      .then((u) => { setUser(u); })
      .catch(() => {})
      .finally(() => setLoadingUser(false));
  }, []);

  const { data: pendingPatients = [] } = useQuery({
    queryKey: ["admin-pending-patients"],
    queryFn: () => entities.Patient.filter({ is_verified: false }, "-created_date"),
    enabled: user?.role === "admin",
  });

  const { data: pendingDispensaries = [] } = useQuery({
    queryKey: ["admin-pending-dispensaries"],
    queryFn: () => entities.Dispensary.filter({ is_enabled: false }, "-created_date"),
    enabled: user?.role === "admin",
  });

  const { data: allDispensaries = [] } = useQuery({
    queryKey: ["admin-all-dispensaries"],
    queryFn: () => entities.Dispensary.list("-created_date"),
    enabled: user?.role === "admin" && tab === "dispensaries",
  });

  const approvePatient = useMutation({
    mutationFn: (id) => entities.Patient.update(id, { is_verified: true }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-pending-patients"] });
      toast.success("Paciente aprobado");
    },
  });

  const rejectPatient = useMutation({
    mutationFn: (id) => entities.Patient.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-pending-patients"] });
      toast.success("Paciente rechazado y eliminado");
    },
  });

  const enableDispensary = useMutation({
    mutationFn: (id) => entities.Dispensary.update(id, { is_enabled: true }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-pending-dispensaries"] });
      queryClient.invalidateQueries({ queryKey: ["admin-all-dispensaries"] });
      toast.success("Dispensario habilitado");
    },
  });

  const disableDispensary = useMutation({
    mutationFn: (id) => entities.Dispensary.update(id, { is_enabled: false }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-all-dispensaries"] });
      toast.success("Dispensario deshabilitado");
    },
  });

  if (loadingUser) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (user?.role !== "admin") {
    return (
      <div className="text-center py-20">
        <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-3" />
        <h2 className="text-lg font-semibold text-stone-800">Acceso restringido</h2>
        <p className="text-stone-500 text-sm mt-1">Solo los administradores pueden acceder a este panel.</p>
      </div>
    );
  }

  const tabs = [
    { key: "patients", label: "Pacientes pendientes", icon: Users, count: pendingPatients.length },
    { key: "dispensaries_pending", label: "Dispensarios pendientes", icon: Building2, count: pendingDispensaries.length },
    { key: "dispensaries", label: "Todos los dispensarios", icon: Store, count: null },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 bg-emerald-50 rounded-xl flex items-center justify-center">
          <Shield className="w-5 h-5 text-emerald-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Panel de Administración</h1>
          <p className="text-stone-500 text-sm">Gestión de usuarios y organizaciones</p>
        </div>
      </div>

      {/* Stats rápidas */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-stone-200/60 p-4 shadow-sm text-center">
          <p className="text-3xl font-bold text-amber-600">{pendingPatients.length}</p>
          <p className="text-xs text-stone-500 mt-1">Pacientes por verificar</p>
        </div>
        <div className="bg-white rounded-2xl border border-stone-200/60 p-4 shadow-sm text-center">
          <p className="text-3xl font-bold text-blue-600">{pendingDispensaries.length}</p>
          <p className="text-xs text-stone-500 mt-1">Dispensarios por aprobar</p>
        </div>
        <div className="bg-white rounded-2xl border border-stone-200/60 p-4 shadow-sm text-center col-span-2 sm:col-span-1">
          <p className="text-3xl font-bold text-emerald-600">{pendingPatients.length + pendingDispensaries.length}</p>
          <p className="text-xs text-stone-500 mt-1">Pendientes total</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-stone-100 rounded-xl p-1 flex-wrap">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                tab === t.key ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-700"
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
              {t.count !== null && t.count > 0 && (
                <span className="bg-amber-500 text-white text-xs rounded-full px-1.5 py-0.5 font-semibold">
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab: Pacientes pendientes */}
      {tab === "patients" && (
        <div className="space-y-3">
          {pendingPatients.length === 0 ? (
            <div className="text-center py-14 bg-white rounded-2xl border border-stone-200/60">
              <CheckCircle className="w-10 h-10 text-emerald-400 mx-auto mb-3" />
              <p className="text-stone-500 font-medium">Sin pacientes pendientes</p>
              <p className="text-sm text-stone-400 mt-1">Todos los pacientes están verificados</p>
            </div>
          ) : (
            pendingPatients.map((p) => (
              <div key={p.id} className="bg-white rounded-2xl border border-stone-200/60 p-5 shadow-sm">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="font-semibold text-stone-900">{p.full_name}</p>
                      <Badge className="bg-amber-100 text-amber-700 border-0 text-xs">
                        <Clock className="w-3 h-3 mr-1 inline" /> Pendiente
                      </Badge>
                    </div>
                    <p className="text-sm text-stone-500">DNI: {p.dni_number}</p>
                    {p.email && <p className="text-sm text-stone-400">{p.email}</p>}
                    {p.province && <p className="text-sm text-stone-400">{p.city}, {p.province}</p>}
                    {p.reprocann_number && (
                      <p className="text-sm text-emerald-600 font-medium mt-1">REPROCANN: {p.reprocann_number}</p>
                    )}
                    {p.membership_tier && (
                      <p className="text-sm text-stone-500 mt-0.5">Plan: <span className="font-medium capitalize">{p.membership_tier}</span></p>
                    )}
                    {p.medical_condition && (
                      <p className="text-xs text-stone-400 mt-2 bg-stone-50 rounded-lg p-2.5 italic">
                        {p.medical_condition}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col gap-2 shrink-0">
                    {p.dni_front_photo && (
                      <a href={p.dni_front_photo} target="_blank" rel="noopener noreferrer"
                        className="text-xs text-emerald-600 hover:underline">Ver DNI frente</a>
                    )}
                    {p.dni_back_photo && (
                      <a href={p.dni_back_photo} target="_blank" rel="noopener noreferrer"
                        className="text-xs text-emerald-600 hover:underline">Ver DNI dorso</a>
                    )}
                    {p.reprocann_credential && (
                      <a href={p.reprocann_credential} target="_blank" rel="noopener noreferrer"
                        className="text-xs text-emerald-600 hover:underline">Ver REPROCANN</a>
                    )}
                  </div>
                </div>
                <div className="flex gap-2 mt-4 pt-4 border-t border-stone-100">
                  <Button
                    size="sm"
                    className="bg-emerald-600 hover:bg-emerald-700 rounded-xl gap-1.5"
                    disabled={approvePatient.isPending}
                    onClick={() => approvePatient.mutate(p.id)}
                  >
                    {approvePatient.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle className="w-3.5 h-3.5" />}
                    Aprobar
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-xl gap-1.5 border-red-200 text-red-500 hover:bg-red-50"
                    disabled={rejectPatient.isPending}
                    onClick={() => {
                      if (confirm(`¿Rechazar y eliminar al paciente ${p.full_name}?`)) {
                        rejectPatient.mutate(p.id);
                      }
                    }}
                  >
                    <XCircle className="w-3.5 h-3.5" /> Rechazar
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab: Dispensarios pendientes */}
      {tab === "dispensaries_pending" && (
        <div className="space-y-3">
          {pendingDispensaries.length === 0 ? (
            <div className="text-center py-14 bg-white rounded-2xl border border-stone-200/60">
              <CheckCircle className="w-10 h-10 text-emerald-400 mx-auto mb-3" />
              <p className="text-stone-500 font-medium">Sin dispensarios pendientes</p>
              <p className="text-sm text-stone-400 mt-1">Todas las organizaciones están habilitadas</p>
            </div>
          ) : (
            pendingDispensaries.map((d) => (
              <div key={d.id} className="bg-white rounded-2xl border border-stone-200/60 p-5 shadow-sm">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="font-semibold text-stone-900">{d.name}</p>
                      <Badge className="bg-blue-100 text-blue-700 border-0 text-xs capitalize">{d.type}</Badge>
                      <Badge className="bg-amber-100 text-amber-700 border-0 text-xs">
                        <Clock className="w-3 h-3 mr-1 inline" /> Pendiente
                      </Badge>
                    </div>
                    {d.email && <p className="text-sm text-stone-500">{d.email}</p>}
                    {d.phone && <p className="text-sm text-stone-400">{d.phone}</p>}
                    {d.province && <p className="text-sm text-stone-400">{d.city}, {d.province}</p>}
                    {d.address && <p className="text-sm text-stone-400">{d.address}</p>}
                    {d.description && (
                      <p className="text-xs text-stone-400 mt-2 bg-stone-50 rounded-lg p-2.5 italic">
                        {d.description}
                      </p>
                    )}
                    {d.products_available?.length > 0 && (
                      <div className="flex gap-1 mt-2 flex-wrap">
                        {d.products_available.map((prod) => (
                          <span key={prod} className="text-xs bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full capitalize">{prod}</span>
                        ))}
                      </div>
                    )}
                    {(d.estatuto_url || d.dni_autoridad_url || d.solicitud_reprocann_url || d.constancia_arca_url) && (
                      <div className="mt-2 flex flex-col gap-1">
                        {d.estatuto_url && (
                          <a href={d.estatuto_url} target="_blank" rel="noopener noreferrer"
                            className="text-xs text-blue-600 hover:underline">📄 Ver estatuto</a>
                        )}
                        {d.dni_autoridad_url && (
                          <a href={d.dni_autoridad_url} target="_blank" rel="noopener noreferrer"
                            className="text-xs text-blue-600 hover:underline">🪪 Ver DNI autoridad</a>
                        )}
                        {d.solicitud_reprocann_url && (
                          <a href={d.solicitud_reprocann_url} target="_blank" rel="noopener noreferrer"
                            className="text-xs text-blue-600 hover:underline">📋 Ver solicitud REPROCANN</a>
                        )}
                        {d.constancia_arca_url && (
                          <a href={d.constancia_arca_url} target="_blank" rel="noopener noreferrer"
                            className="text-xs text-blue-600 hover:underline">🏛️ Ver data fiscal ARCA</a>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex gap-2 mt-4 pt-4 border-t border-stone-100">
                  <Button
                    size="sm"
                    className="bg-emerald-600 hover:bg-emerald-700 rounded-xl gap-1.5"
                    disabled={enableDispensary.isPending}
                    onClick={() => enableDispensary.mutate(d.id)}
                  >
                    {enableDispensary.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle className="w-3.5 h-3.5" />}
                    Habilitar
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-xl gap-1.5 border-red-200 text-red-500 hover:bg-red-50"
                    onClick={() => {
                      if (confirm(`¿Rechazar a ${d.name}?`)) {
                        entities.Dispensary.delete(d.id).then(() => {
                          queryClient.invalidateQueries({ queryKey: ["admin-pending-dispensaries"] });
                          toast.success("Organización rechazada");
                        });
                      }
                    }}
                  >
                    <XCircle className="w-3.5 h-3.5" /> Rechazar
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab: Todos los dispensarios */}
      {tab === "dispensaries" && (
        <div className="space-y-3">
          {allDispensaries.length === 0 ? (
            <div className="text-center py-14 bg-white rounded-2xl border border-stone-200/60">
              <Store className="w-10 h-10 text-stone-300 mx-auto mb-3" />
              <p className="text-stone-500 font-medium">Sin dispensarios registrados</p>
            </div>
          ) : (
            allDispensaries.map((d) => (
              <div key={d.id} className="bg-white rounded-2xl border border-stone-200/60 p-5 shadow-sm flex items-center justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="font-semibold text-stone-900">{d.name}</p>
                    <Badge className="bg-stone-100 text-stone-700 border-0 text-xs capitalize">{d.type}</Badge>
                    <Badge className={`border-0 text-xs ${d.is_enabled ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-600"}`}>
                      {d.is_enabled ? "Activo" : "Inactivo"}
                    </Badge>
                  </div>
                  {d.email && <p className="text-sm text-stone-400">{d.email}</p>}
                  {d.province && <p className="text-sm text-stone-400">{d.city}, {d.province}</p>}
                </div>
                <div>
                  {d.is_enabled ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-xl border-red-200 text-red-500 hover:bg-red-50 gap-1.5"
                      disabled={disableDispensary.isPending}
                      onClick={() => {
                        if (confirm(`¿Deshabilitar a ${d.name}?`)) disableDispensary.mutate(d.id);
                      }}
                    >
                      <XCircle className="w-3.5 h-3.5" /> Deshabilitar
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      className="bg-emerald-600 hover:bg-emerald-700 rounded-xl gap-1.5"
                      disabled={enableDispensary.isPending}
                      onClick={() => enableDispensary.mutate(d.id)}
                    >
                      <CheckCircle className="w-3.5 h-3.5" /> Habilitar
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}