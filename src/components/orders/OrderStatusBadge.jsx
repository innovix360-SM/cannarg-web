import React from "react";
import { Clock, CheckCircle2, XCircle, PackageCheck } from "lucide-react";

const config = {
  pendiente:  { label: "Pendiente",  icon: Clock,         bg: "bg-amber-50",   text: "text-amber-700",  border: "border-amber-200" },
  aceptado:   { label: "Aceptado",   icon: CheckCircle2,  bg: "bg-emerald-50", text: "text-emerald-700",border: "border-emerald-200" },
  rechazado:  { label: "Rechazado",  icon: XCircle,       bg: "bg-red-50",     text: "text-red-600",    border: "border-red-200" },
  completado: { label: "Completado", icon: PackageCheck,  bg: "bg-blue-50",    text: "text-blue-700",   border: "border-blue-200" },
};

export default function OrderStatusBadge({ status }) {
  const c = config[status] || config.pendiente;
  const Icon = c.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${c.bg} ${c.text} ${c.border}`}>
      <Icon className="w-3.5 h-3.5" />
      {c.label}
    </span>
  );
}