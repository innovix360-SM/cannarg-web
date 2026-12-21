import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { entities } from "@/api/entities";
import { useAuth } from "@/lib/AuthContext";
import { ShoppingCart, Package } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import OrderStatusBadge from "../components/orders/OrderStatusBadge";

const productColors = {
  flores: "bg-green-100 text-green-700",
  aceite: "bg-amber-100 text-amber-700",
  comestibles: "bg-purple-100 text-purple-700",
};

export default function MyOrders() {
  const [patient, setPatient] = useState(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    base44.auth.me().then(async (u) => {
      const patients = await entities.Patient.filter({ email: u.email });
      if (patients.length > 0) setPatient(patients[0]);
    }).catch(() => {});
  }, []);

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["my-orders", patient?.id],
    queryFn: () => entities.Order.filter({ patient_id: patient.id }, "-created_date"),
    enabled: !!patient,
    refetchInterval: 15000, // poll every 15s for status updates
  });

  // Real-time subscription
  useEffect(() => {
    const unsub = entities.Order.subscribe(() => {
      queryClient.invalidateQueries({ queryKey: ["my-orders", patient?.id] });
    });
    return unsub;
  }, [patient?.id, queryClient]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Mis Pedidos</h1>
        <p className="text-stone-500 text-sm mt-1">Seguí el estado de tus pedidos en tiempo real</p>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <div key={i} className="bg-white rounded-2xl h-24 animate-pulse border border-stone-100" />)}
        </div>
      ) : !patient ? (
        <div className="text-center py-16">
          <ShoppingCart className="w-12 h-12 text-stone-300 mx-auto mb-3" />
          <p className="text-stone-500 font-medium">Completá tu perfil primero</p>
        </div>
      ) : orders.length === 0 ? (
        <div className="text-center py-16">
          <Package className="w-12 h-12 text-stone-300 mx-auto mb-3" />
          <p className="text-stone-500 font-medium">Aún no tenés pedidos</p>
          <p className="text-sm text-stone-400 mt-1">Visitá un dispensario y hacé tu primer pedido</p>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <div key={order.id} className="bg-white rounded-2xl border border-stone-200/60 p-5 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div>
                  <p className="font-semibold text-stone-900">{order.product_name || order.product_type}</p>
                  <p className="text-sm text-stone-500">{order.dispensary_name}</p>
                </div>
                <OrderStatusBadge status={order.status} />
              </div>

              <div className="flex flex-wrap gap-2 text-xs text-stone-500 mb-3">
                <span className={`px-2 py-0.5 rounded-full font-medium ${productColors[order.product_type]}`}>
                  {order.product_type}
                </span>
                <span>{order.quantity} {order.unit}</span>
                {order.created_date && (
                  <span>{format(new Date(order.created_date), "d MMM yyyy, HH:mm", { locale: es })}</span>
                )}
              </div>

              {order.notes && (
                <p className="text-xs text-stone-400 italic mb-2">"{order.notes}"</p>
              )}

              {order.status === "rechazado" && order.rejection_reason && (
                <div className="bg-red-50 border border-red-100 rounded-xl p-3">
                  <p className="text-xs text-red-600 font-medium">Motivo de rechazo:</p>
                  <p className="text-xs text-red-500 mt-0.5">{order.rejection_reason}</p>
                </div>
              )}

              {order.status === "aceptado" && (
                <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-3">
                  <p className="text-xs text-emerald-700 font-medium">✓ Tu pedido fue aceptado. Podés acercarte al dispensario.</p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}