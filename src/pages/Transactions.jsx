import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { entities } from "@/api/entities";
import { useAuth } from "@/lib/AuthContext";
import { Receipt, Flower2, Droplets, Cookie, Star, Store } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { es } from "date-fns/locale";

const productIcons = { flores: Flower2, aceite: Droplets, comestibles: Cookie };
const productColors = {
  flores: "bg-green-100 text-green-700",
  aceite: "bg-amber-100 text-amber-700",
  comestibles: "bg-purple-100 text-purple-700",
};

export default function Transactions() {
  const [patient, setPatient] = useState(null);

  useEffect(() => {
    base44.auth.me().then(async (u) => {
      const patients = await entities.Patient.filter({ email: u.email });
      if (patients.length > 0) setPatient(patients[0]);
    }).catch(() => {});
  }, []);

  const { data: transactions = [], isLoading } = useQuery({
    queryKey: ["my-transactions", patient?.id],
    queryFn: () => entities.Transaction.filter({ patient_id: patient.id }, "-created_date"),
    enabled: !!patient,
  });

  // Group by dispensary
  const grouped = transactions.reduce((acc, tx) => {
    const key = tx.dispensary_id;
    if (!acc[key]) acc[key] = { name: tx.dispensary_name, count: 0, transactions: [] };
    acc[key].count++;
    acc[key].transactions.push(tx);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Mis Transacciones</h1>
          <p className="text-stone-500 text-sm mt-1">Historial de compras y puntos</p>
        </div>
        {patient && (
          <div className="bg-gradient-to-br from-amber-400 to-orange-500 text-white rounded-2xl px-5 py-3 text-center shadow-lg shadow-amber-500/20">
            <p className="text-2xl font-bold">{patient.points || 0}</p>
            <p className="text-xs text-amber-100">Puntos</p>
          </div>
        )}
      </div>

      {/* Summary by dispensary */}
      {Object.keys(grouped).length > 0 && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {Object.entries(grouped).map(([dispId, data]) => (
            <div key={dispId} className="bg-white rounded-2xl border border-stone-200/60 p-4 flex items-center gap-3 shadow-sm">
              <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center">
                <Store className="w-5 h-5 text-emerald-600" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium text-stone-800">{data.name}</p>
                <p className="text-xs text-stone-400">{data.count} compra{data.count !== 1 ? "s" : ""} · {data.count} pts</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Transaction list */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white rounded-2xl h-20 animate-pulse border border-stone-100" />
          ))}
        </div>
      ) : !patient ? (
        <div className="text-center py-16">
          <Receipt className="w-12 h-12 text-stone-300 mx-auto mb-3" />
          <p className="text-stone-500 font-medium">Completá tu perfil primero</p>
          <p className="text-sm text-stone-400 mt-1">Necesitás tener tu perfil de paciente creado</p>
        </div>
      ) : transactions.length === 0 ? (
        <div className="text-center py-16">
          <Receipt className="w-12 h-12 text-stone-300 mx-auto mb-3" />
          <p className="text-stone-500 font-medium">No tenés transacciones aún</p>
          <p className="text-sm text-stone-400 mt-1">Visitá un dispensario y registrá tu primera compra</p>
        </div>
      ) : (
        <div className="space-y-3">
          {transactions.map((tx) => {
            const Icon = productIcons[tx.product_type] || Receipt;
            return (
              <div key={tx.id} className="bg-white rounded-2xl border border-stone-200/60 p-4 sm:p-5 flex items-center gap-4 shadow-sm hover:shadow-md transition-shadow">
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${productColors[tx.product_type] || "bg-stone-100 text-stone-600"}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <p className="font-medium text-stone-800 text-sm truncate">{tx.product_name || tx.product_type}</p>
                    <Badge className={`${productColors[tx.product_type]} border-0 text-xs`}>
                      {tx.product_type}
                    </Badge>
                  </div>
                  <p className="text-xs text-stone-400">
                    {tx.dispensary_name} · {tx.quantity} {tx.unit}
                    {tx.created_date && ` · ${format(new Date(tx.created_date), "d MMM yyyy", { locale: es })}`}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  {tx.amount > 0 && <p className="font-semibold text-stone-800">${tx.amount}</p>}
                  <div className="flex items-center gap-1 text-amber-500 text-xs font-medium">
                    <Star className="w-3 h-3" /> +1 pt
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}