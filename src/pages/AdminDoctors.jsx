import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { entities } from "@/api/entities";
import { useAuth } from "@/lib/AuthContext";
import { Loader2, Check, X, Stethoscope, Eye } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import DocumentLink from "@/components/doctor/DocumentLink";

export default function AdminDoctors() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [viewing, setViewing] = useState(null);

  useEffect(() => {
    base44.auth.me().then((u) => {
      setUser(u);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const { data: doctors = [], isLoading } = useQuery({
    queryKey: ["doctors", "all"],
    queryFn: () => entities.Doctor.list(),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...patch }) => entities.Doctor.update(id, patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["doctors"] });
      toast({ title: "Estado actualizado", variant: "success" });
    },
    onError: () => toast({ title: "Error al actualizar", variant: "destructive" }),
  });

  if (loading) {
    return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-stone-400" /></div>;
  }

  if (user?.role !== "admin") {
    return <p className="text-stone-500 text-center py-16">Acceso restringido a administradores.</p>;
  }

  if (viewing) {
    const d = viewing;
    return (
      <div className="max-w-2xl mx-auto space-y-5">
        <button onClick={() => setViewing(null)} className="text-sm text-stone-500 hover:text-stone-900">← Volver</button>
        <div className="bg-white rounded-2xl border border-stone-100 p-6 space-y-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-emerald-100 flex items-center justify-center overflow-hidden">
              {d.photo_url ? <img src={d.photo_url} alt={d.full_name} className="w-full h-full object-cover" /> : <Stethoscope className="w-7 h-7 text-emerald-600" />}
            </div>
            <div>
              <h2 className="text-lg font-bold text-stone-900">{d.full_name}</h2>
              <p className="text-sm text-stone-500">{d.specialty}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div><p className="text-stone-400 text-xs">Matrícula</p><p className="font-medium">{d.matricula}</p></div>
            <div><p className="text-stone-400 text-xs">Email</p><p className="font-medium break-all">{d.email}</p></div>
            <div><p className="text-stone-400 text-xs">Teléfono</p><p className="font-medium">{d.phone || "—"}</p></div>
            <div><p className="text-stone-400 text-xs">Ubicación</p><p className="font-medium">{[d.city, d.province].filter(Boolean).join(", ") || "—"}</p></div>
          </div>
          {d.bio && <div><p className="text-stone-400 text-xs mb-1">Bio</p><p className="text-sm text-stone-700">{d.bio}</p></div>}
          <div className="flex items-center gap-2">
            <span className={`text-xs px-2 py-1 rounded-full ${d.is_verified ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
              {d.is_verified ? "Verificado" : "Pendiente"}
            </span>
            {d.public_key && <span className="text-xs text-stone-400">Clave pública: ✓</span>}
          </div>

          <div className="space-y-3 pt-4 border-t border-stone-100">
            <p className="text-stone-400 text-xs">Documentación profesional</p>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-stone-200 p-3">
                <p className="text-xs text-stone-500 mb-1">Título de médico</p>
                {d.degree_url ? <DocumentLink fileUri={d.degree_url} /> : <p className="text-xs text-red-500">No cargado</p>}
              </div>
              <div className="rounded-xl border border-stone-200 p-3">
                <p className="text-xs text-stone-500 mb-1">Diploma de especialidad</p>
                {d.specialty_diploma_url ? <DocumentLink fileUri={d.specialty_diploma_url} /> : <p className="text-xs text-red-500">No cargado</p>}
              </div>
            </div>
            <span className={`inline-block text-xs px-2 py-1 rounded-full ${d.credentials_verified ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
              {d.credentials_verified ? "Documentación validada" : "Documentación sin validar"}
            </span>
            <div>
              <button
                onClick={() => {
                  updateMutation.mutate({ id: d.id, credentials_verified: !d.credentials_verified });
                  setViewing({ ...d, credentials_verified: !d.credentials_verified });
                }}
                className={`h-10 px-4 rounded-xl text-sm font-medium flex items-center justify-center gap-1.5 ${
                  d.credentials_verified ? "bg-stone-100 hover:bg-stone-200 text-stone-700" : "bg-blue-600 hover:bg-blue-700 text-white"
                }`}
              >
                {d.credentials_verified ? <X className="w-4 h-4" /> : <Check className="w-4 h-4" />}
                {d.credentials_verified ? "Quitar validación" : "Validar documentación"}
              </button>
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            {!d.is_verified && (
              <button onClick={() => { updateMutation.mutate({ id: d.id, is_verified: true }); setViewing(null); }} className="flex-1 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium flex items-center justify-center gap-1.5">
                <Check className="w-4 h-4" /> Aprobar
              </button>
            )}
            {d.is_verified && (
              <button onClick={() => { updateMutation.mutate({ id: d.id, is_verified: false }); setViewing(null); }} className="flex-1 h-10 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-sm font-medium flex items-center justify-center gap-1.5">
                <X className="w-4 h-4" /> Deshabilitar
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Gestión de médicos</h1>
        <p className="text-stone-500 text-sm mt-1">Verificación y administración de profesionales</p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-stone-400" /></div>
      ) : doctors.length === 0 ? (
        <p className="text-stone-500 text-center py-16">No hay médicos registrados.</p>
      ) : (
        <div className="bg-white rounded-2xl border border-stone-100 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-stone-50 text-stone-500 text-xs uppercase tracking-wider">
              <tr>
                <th className="text-left p-4 font-medium">Médico</th>
                <th className="text-left p-4 font-medium hidden sm:table-cell">Especialidad</th>
                <th className="text-left p-4 font-medium hidden md:table-cell">Provincia</th>
                <th className="text-left p-4 font-medium">Estado</th>
                <th className="text-right p-4 font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {doctors.map((d) => (
                <tr key={d.id} className="hover:bg-stone-50">
                  <td className="p-4">
                    <p className="font-medium text-stone-900">{d.full_name}</p>
                    <p className="text-xs text-stone-400">Mat. {d.matricula}</p>
                  </td>
                  <td className="p-4 hidden sm:table-cell text-stone-600">{d.specialty || "—"}</td>
                  <td className="p-4 hidden md:table-cell text-stone-600">{d.province || "—"}</td>
                  <td className="p-4">
                    <span className={`text-xs px-2 py-1 rounded-full ${d.is_verified ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
                      {d.is_verified ? "Verificado" : "Pendiente"}
                    </span>
                    {!d.credentials_verified && (
                      <span className="block mt-1 text-xs text-amber-600">Docs. sin validar</span>
                    )}
                  </td>
                  <td className="p-4">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => setViewing(d)} className="p-2 rounded-lg hover:bg-stone-100 text-stone-500" title="Ver perfil">
                        <Eye className="w-4 h-4" />
                      </button>
                      {!d.is_verified ? (
                        <button onClick={() => updateMutation.mutate({ id: d.id, is_verified: true })} className="p-2 rounded-lg hover:bg-emerald-100 text-emerald-600" title="Aprobar">
                          <Check className="w-4 h-4" />
                        </button>
                      ) : (
                        <button onClick={() => updateMutation.mutate({ id: d.id, is_verified: false })} className="p-2 rounded-lg hover:bg-red-100 text-red-600" title="Rechazar">
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}