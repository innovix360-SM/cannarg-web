import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { entities } from "@/api/entities";
import { useAuth } from "@/lib/AuthContext";
import { ClipboardList, Check, X, PackageCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { toast } from "sonner";
import OrderStatusBadge from "../components/orders/OrderStatusBadge";

const productColors = {
  flores: "bg-green-100 text-green-700",
  aceite: "bg-amber-100 text-amber-700",
  comestibles: "bg-purple-100 text-purple-700",
};

const statusTabs = [
  { key: "pendiente", label: "Pendientes" },
  { key: "aceptado", label: "Aceptados" },
  { key: "rechazado", label: "Rechazados" },
  { key: "completado", label: "Completados" },
];

export default function DispensaryOrders() {
  const [dispensary, setDispensary] = useState(null);
  const [tab, setTab] = useState("pendiente");
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const queryClient = useQueryClient();

  useEffect(() => {
    base44.auth.me().then(async (u) => {
      const list = await entities.Dispensary.filter({ email: u.email });
      if (list.length > 0) setDispensary(list[0]);
    }).catch(() => {});
  }, []);

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["dispensary-orders", dispensary?.id],
    queryFn: () => entities.Order.filter({ dispensary_id: dispensary.id }, "-created_date"),
    enabled: !!dispensary,
    refetchInterval: 15000,
  });

  // Real-time subscription
  useEffect(() => {
    const unsub = entities.Order.subscribe(() => {
      queryClient.invalidateQueries({ queryKey: ["dispensary-orders", dispensary?.id] });
    });
    return unsub;
  }, [dispensary?.id, queryClient]);

  const updateStatus = async (orderId, status, extra = {}) => {
    await entities.Order.update(orderId, { status, ...extra });
    queryClient.invalidateQueries({ queryKey: ["dispensary-orders", dispensary?.id] });
    toast.success(`Pedido marcado como ${status}`);
    setRejectTarget(null);
    setRejectReason("");
  };

  const filtered = orders.filter((o) => o.status === tab);
  const pendingCount = orders.filter((o) => o.status === "pendiente").length;

  if (!dispensary) {
    return (
      <div className="text-center py-20">
        <ClipboardList className="w-12 h-12 text-stone-300 mx-auto mb-3" />
        <p className="text-stone-500 font-medium">Esta página es solo para dispensarios</p>
        <p className="text-sm text-stone-400 mt-1">Tu email debe coincidir con el email de un dispensario registrado</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Gestión de Pedidos</h1>
          <p className="text-stone-500 text-sm mt-1">{dispensary.name}</p>
        </div>
        {pendingCount > 0 && (
          <div className="bg-amber-500 text-white rounded-2xl px-4 py-2 text-center shadow-lg shadow-amber-500/20">
            <p className="text-xl font-bold">{pendingCount}</p>
            <p className="text-xs text-amber-100">pendiente{pendingCount !== 1 ? "s" : ""}</p>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-stone-100 rounded-xl p-1 w-fit">
        {statusTabs.map((t) => {
          const count = orders.filter((o) => o.status === t.key).length;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5 ${
                tab === t.key ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-700"
              }`}
            >
              {t.label}
              {count > 0 && (
                <span className={`text-xs rounded-full px-1.5 py-0.5 font-semibold ${
                  t.key === "pendiente" ? "bg-amber-500 text-white" : "bg-stone-200 text-stone-600"
                }`}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Orders */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => <div key={i} className="bg-white rounded-2xl h-28 animate-pulse border border-stone-100" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-14">
          <ClipboardList className="w-10 h-10 text-stone-300 mx-auto mb-3" />
          <p className="text-stone-400 text-sm">No hay pedidos {statusTabs.find(t => t.key === tab)?.label.toLowerCase()}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((order) => (
            <div key={order.id} className="bg-white rounded-2xl border border-stone-200/60 p-5 shadow-sm space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-stone-900">{order.product_name || order.product_type}</p>
                  <p className="text-sm text-stone-500 mt-0.5">{order.patient_name}</p>
                </div>
                <OrderStatusBadge status={order.status} />
              </div>

              <div className="flex flex-wrap gap-2 text-xs text-stone-500">
                <span className={`px-2 py-0.5 rounded-full font-medium ${productColors[order.product_type]}`}>
                  {order.product_type}
                </span>
                <span>{order.quantity} {order.unit}</span>
                {order.created_date && (
                  <span>{format(new Date(order.created_date), "d MMM yyyy, HH:mm", { locale: es })}</span>
                )}
              </div>

              {order.notes && (
                <p className="text-xs text-stone-400 bg-stone-50 rounded-lg p-2.5 italic">
                  "{order.notes}"
                </p>
              )}

              {order.rejection_reason && (
                <p className="text-xs text-red-500 bg-red-50 rounded-lg p-2.5">
                  Motivo rechazo: {order.rejection_reason}
                </p>
              )}

              {/* Actions for pending */}
              {order.status === "pendiente" && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    size="sm"
                    className="bg-emerald-600 hover:bg-emerald-700 rounded-xl gap-1.5"
                    onClick={() => updateStatus(order.id, "aceptado")}
                  >
                    <Check className="w-3.5 h-3.5" /> Aceptar
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-xl gap-1.5 border-red-200 text-red-600 hover:bg-red-50"
                    onClick={() => setRejectTarget(order.id)}
                  >
                    <X className="w-3.5 h-3.5" /> Rechazar
                  </Button>
                </div>
              )}

              {/* Actions for accepted */}
              {order.status === "aceptado" && (
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-xl gap-1.5 border-blue-200 text-blue-600 hover:bg-blue-50"
                  onClick={() => updateStatus(order.id, "completado")}
                >
                  <PackageCheck className="w-3.5 h-3.5" /> Marcar como completado
                </Button>
              )}

              {/* Reject reason inline */}
              {rejectTarget === order.id && (
                <div className="space-y-2 pt-1">
                  <Textarea
                    placeholder="Motivo del rechazo (opcional)"
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    className="rounded-xl text-sm"
                    rows={2}
                  />
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      className="bg-red-500 hover:bg-red-600 rounded-xl"
                      onClick={() => updateStatus(order.id, "rechazado", { rejection_reason: rejectReason })}
                    >
                      Confirmar rechazo
                    </Button>
                    <Button size="sm" variant="outline" className="rounded-xl" onClick={() => setRejectTarget(null)}>
                      Cancelar
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}