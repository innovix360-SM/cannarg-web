import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Store, Receipt, Gift, User, Star, TrendingUp, Leaf } from "lucide-react";
import StatsCard from "../components/home/StatsCard";
import QuickAction from "../components/home/QuickAction";
import DispensaryCard from "../components/dispensary/DispensaryCard";

export default function Home() {
  const [patient, setPatient] = useState(null);
  const [user, setUser] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    base44.auth.me().then(async (u) => {
      setUser(u);
      const [patients, dispensaries, doctors] = await Promise.all([
        base44.entities.Patient.filter({ email: u.email }),
        base44.entities.Dispensary.filter({ email: u.email }),
        base44.entities.Doctor.filter({ user_email: u.email }),
      ]);
      if (patients.length === 0 && dispensaries.length === 0 && doctors.length === 0) {
        navigate(createPageUrl("Onboarding"));
        return;
      }
      if (doctors.length > 0 && patients.length === 0 && dispensaries.length === 0) {
        navigate(createPageUrl("DoctorDashboard"));
        return;
      }
      if (patients.length > 0) setPatient(patients[0]);
    }).catch(() => {});
  }, []);

  const { data: dispensaries = [] } = useQuery({
    queryKey: ["dispensaries-top"],
    queryFn: () => base44.entities.Dispensary.filter({ is_enabled: true }, "-created_date", 4),
  });

  const { data: transactions = [] } = useQuery({
    queryKey: ["my-transactions", patient?.id],
    queryFn: () => patient ? base44.entities.Transaction.filter({ patient_id: patient.id }) : [],
    enabled: !!patient,
  });

  return (
    <div className="space-y-8">
      {/* Hero */}
      <div className="relative overflow-hidden bg-gradient-to-br from-emerald-600 via-green-600 to-teal-700 rounded-3xl p-8 sm:p-10 text-white">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/4" />
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/4" />
        <div className="relative">
          <div className="flex items-center gap-2 mb-3">
            <Leaf className="w-5 h-5 text-emerald-200" />
            <span className="text-emerald-200 text-sm font-medium">CannArgentina</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold mb-2">
            Hola, {patient?.full_name || user?.full_name || "Paciente"} 👋
          </h1>
          <p className="text-emerald-100 text-base max-w-lg">
            Accedé a dispensarios habilitados, acumulá puntos y canjeá recompensas.
          </p>
          {patient && (
            <div className="mt-6 flex items-center gap-4">
              <div className="bg-white/15 backdrop-blur-sm rounded-xl px-5 py-3">
                <p className="text-2xl font-bold">{patient.points || 0}</p>
                <p className="text-xs text-emerald-200">Puntos</p>
              </div>
              <div className="bg-white/15 backdrop-blur-sm rounded-xl px-5 py-3">
                <p className="text-2xl font-bold">{transactions.length}</p>
                <p className="text-xs text-emerald-200">Compras</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Stats */}
      {patient && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatsCard icon={Star} label="Puntos Acumulados" value={patient.points || 0} color="bg-gradient-to-br from-amber-400 to-orange-500" />
          <StatsCard icon={Receipt} label="Transacciones" value={transactions.length} color="bg-gradient-to-br from-blue-400 to-indigo-500" />
          <StatsCard icon={Store} label="Dispensarios" value={dispensaries.length} color="bg-gradient-to-br from-emerald-400 to-green-500" />
          <StatsCard icon={TrendingUp} label="Recompensas" value="-" color="bg-gradient-to-br from-purple-400 to-violet-500" />
        </div>
      )}

      {/* Quick Actions */}
      <div>
        <h2 className="text-lg font-semibold text-stone-900 mb-4">Acciones Rápidas</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <QuickAction icon={Store} label="Ver Dispensarios" description="Explorá todos los dispensarios" page="Dispensaries" color="bg-gradient-to-br from-emerald-400 to-green-500" />
          <QuickAction icon={Receipt} label="Mis Compras" description="Historial de transacciones" page="Transactions" color="bg-gradient-to-br from-blue-400 to-indigo-500" />
          <QuickAction icon={Gift} label="Canjear Puntos" description="Usá tus puntos acumulados" page="Rewards" color="bg-gradient-to-br from-purple-400 to-violet-500" />
          <QuickAction icon={User} label="Mi Perfil" description="Documentación y datos" page="Profile" color="bg-gradient-to-br from-amber-400 to-orange-500" />
        </div>
      </div>

      {/* Featured Dispensaries */}
      {dispensaries.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold text-stone-900 mb-4">Dispensarios Destacados</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {dispensaries.map((d) => (
              <DispensaryCard key={d.id} dispensary={d} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}