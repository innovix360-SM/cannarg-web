import React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { CheckCircle, XCircle, Loader2, Users, Stethoscope, Building2, CheckCheck } from "lucide-react";
import { toast } from "sonner";

const SECTIONS = [
  {
    key: "patients",
    label: "Pacientes",
    icon: Users,
    entity: "Patient",
    flag: "is_verified",
    query: { is_verified: false },
    queryKey: "admin-pending-patients",
    name: (d) => d.full_name,
    details: (d) => [`DNI ${d.dni_number || "—"}`, d.email, [d.city, d.province].filter(Boolean).join(", ")],
  },
  {
    key: "doctors",
    label: "Médicos",
    icon: Stethoscope,
    entity: "Doctor",
    flag: "is_verified",
    query: { is_verified: false },
    queryKey: "admin-pending-doctors",
    name: (d) => d.full_name,
    details: (d) => [
      `Mat. ${d.matricula || "—"}`,
      d.specialty,
      d.email,
      d.credentials_verified ? "Documentación validada" : "Documentación sin validar",
    ],
  },
  {
    key: "orgs",
    label: "ONGs y cultivadores",
    icon: Building2,
    entity: "Dispensary",
    flag: "is_enabled",
    query: { is_enabled: false },
    queryKey: "admin-pending-orgs",
    name: (d) => d.name,
    details: (d) => [d.type, d.email, [d.city, d.province].filter(Boolean).join(", ")],
  },
];

export default function PendingApprovals() {
  return (
    <div className="space-y-8">
      {SECTIONS.map((section) => (
        <ApprovalSection key={section.key} section={section} />
      ))}
    </div>
  );
}

function ApprovalSection({ section }) {
  const queryClient = useQueryClient();
  const Icon = section.icon;

  const { data: items = [], isLoading } = useQuery({
    queryKey: [section.queryKey],
    queryFn: () => base44.entities[section.entity].filter(section.query, "-created_date"),
  });

  const approve = useMutation({
    mutationFn: (id) => base44.entities[section.entity].update(id, { [section.flag]: true }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [section.queryKey] });
      toast.success("Alta aprobada");
    },
  });

  const reject = useMutation({
    mutationFn: (id) => base44.entities[section.entity].delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [section.queryKey] });
      toast.success("Alta rechazada");
    },
  });

  const approveAll = useMutation({
    mutationFn: () => base44.entities[section.entity].updateMany(section.query, { $set: { [section.flag]: true } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [section.queryKey] });
      toast.success("Todas las altas aprobadas");
    },
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Icon className="w-4 h-4 text-stone-500" />
          <h2 className="font-semibold text-stone-800">{section.label}</h2>
          {items.length > 0 && (
            <span className="bg-amber-500 text-white text-xs rounded-full px-1.5 py-0.5 font-semibold">{items.length}</span>
          )}
        </div>
        {items.length > 1 && (
          <Button
            size="sm"
            variant="outline"
            className="rounded-xl gap-1.5 border-emerald-200 text-emerald-700 hover:bg-emerald-50"
            disabled={approveAll.isPending}
            onClick={() => approveAll.mutate()}
          >
            {approveAll.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCheck className="w-3.5 h-3.5" />}
            Aprobar todas
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-8">
          <Loader2 className="w-5 h-5 animate-spin text-stone-400" />
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200/60 p-5 text-center">
          <CheckCircle className="w-7 h-7 text-emerald-400 mx-auto mb-2" />
          <p className="text-sm text-stone-500">Sin altas pendientes</p>
        </div>
      ) : (
        items.map((item) => (
          <div key={item.id} className="bg-white rounded-2xl border border-stone-200/60 p-5 shadow-sm">
            <p className="font-semibold text-stone-900">{section.name(item)}</p>
            <div className="mt-1 space-y-0.5">
              {section.details(item).filter(Boolean).map((line, i) => (
                <p key={i} className="text-sm text-stone-500 capitalize">{line}</p>
              ))}
            </div>
            <div className="flex gap-2 mt-4 pt-4 border-t border-stone-100">
              <Button
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-700 rounded-xl gap-1.5"
                disabled={approve.isPending}
                onClick={() => approve.mutate(item.id)}
              >
                {approve.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle className="w-3.5 h-3.5" />}
                Aprobar alta
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="rounded-xl gap-1.5 border-red-200 text-red-500 hover:bg-red-50"
                disabled={reject.isPending}
                onClick={() => {
                  if (confirm(`¿Rechazar el alta de ${section.name(item)}? Se eliminará el registro.`)) {
                    reject.mutate(item.id);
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
  );
}