import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { entities } from "@/api/entities";
import { useAuth } from "@/lib/AuthContext";
import { Gift, Star, Check, Clock, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { format } from "date-fns";
import { es } from "date-fns/locale";

const rewardTiers = [
  { points: 5, discount: "5% de descuento en tu próxima compra", color: "from-emerald-400 to-green-500" },
  { points: 10, discount: "10% de descuento en tu próxima compra", color: "from-blue-400 to-indigo-500" },
  { points: 20, discount: "15% de descuento + producto gratis", color: "from-purple-400 to-violet-500" },
  { points: 50, discount: "25% de descuento en cualquier producto", color: "from-amber-400 to-orange-500" },
];

const statusConfig = {
  pendiente: { icon: Clock, color: "bg-amber-100 text-amber-700", label: "Pendiente" },
  canjeado: { icon: Check, color: "bg-emerald-100 text-emerald-700", label: "Canjeado" },
  vencido: { icon: X, color: "bg-red-100 text-red-700", label: "Vencido" },
};

export default function Rewards() {
  const [patient, setPatient] = useState(null);
  const [redeemOpen, setRedeemOpen] = useState(false);
  const [selectedTier, setSelectedTier] = useState(null);
  const [dispensaryId, setDispensaryId] = useState("");
  const queryClient = useQueryClient();

  useEffect(() => {
    base44.auth.me().then(async (u) => {
      const patients = await entities.Patient.filter({ email: u.email });
      if (patients.length > 0) setPatient(patients[0]);
    }).catch(() => {});
  }, []);

  const { data: rewards = [] } = useQuery({
    queryKey: ["my-rewards", patient?.id],
    queryFn: () => entities.Reward.filter({ patient_id: patient.id }, "-created_date"),
    enabled: !!patient,
  });

  const { data: dispensaries = [] } = useQuery({
    queryKey: ["dispensaries-list"],
    queryFn: () => entities.Dispensary.filter({ is_enabled: true }),
  });

  const redeemMutation = useMutation({
    mutationFn: async () => {
      const disp = dispensaries.find((d) => d.id === dispensaryId);
      await entities.Reward.create({
        patient_id: patient.id,
        dispensary_id: dispensaryId,
        dispensary_name: disp?.name || "",
        points_redeemed: selectedTier.points,
        discount_description: selectedTier.discount,
        status: "pendiente",
      });
      await entities.Patient.update(patient.id, {
        points: (patient.points || 0) - selectedTier.points,
      });
      setPatient({ ...patient, points: (patient.points || 0) - selectedTier.points });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-rewards"] });
      setRedeemOpen(false);
      setSelectedTier(null);
      setDispensaryId("");
      toast.success("¡Recompensa canjeada con éxito!");
    },
  });

  const currentPoints = patient?.points || 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Recompensas</h1>
          <p className="text-stone-500 text-sm mt-1">Canjeá tus puntos por descuentos</p>
        </div>
        <div className="bg-gradient-to-br from-amber-400 to-orange-500 text-white rounded-2xl px-5 py-3 text-center shadow-lg shadow-amber-500/20">
          <p className="text-2xl font-bold">{currentPoints}</p>
          <p className="text-xs text-amber-100">Puntos disponibles</p>
        </div>
      </div>

      {/* Tiers */}
      <div>
        <h2 className="text-lg font-semibold text-stone-900 mb-4">Niveles de Canje</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          {rewardTiers.map((tier) => {
            const canRedeem = currentPoints >= tier.points;
            return (
              <div
                key={tier.points}
                className={`relative rounded-2xl border overflow-hidden transition-all ${
                  canRedeem ? "border-emerald-200 shadow-sm hover:shadow-md" : "border-stone-200 opacity-60"
                }`}
              >
                <div className={`h-2 bg-gradient-to-r ${tier.color}`} />
                <div className="p-5 bg-white">
                  <div className="flex items-center gap-2 mb-2">
                    <Star className="w-5 h-5 text-amber-400" />
                    <span className="text-xl font-bold text-stone-900">{tier.points} pts</span>
                  </div>
                  <p className="text-sm text-stone-600 mb-4">{tier.discount}</p>
                  <Button
                    disabled={!canRedeem}
                    onClick={() => {
                      setSelectedTier(tier);
                      setRedeemOpen(true);
                    }}
                    className={`w-full rounded-xl ${canRedeem ? "bg-emerald-600 hover:bg-emerald-700" : ""}`}
                    variant={canRedeem ? "default" : "outline"}
                    size="sm"
                  >
                    {canRedeem ? "Canjear" : `Necesitás ${tier.points - currentPoints} pts más`}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Redeem dialog */}
      <Dialog open={redeemOpen} onOpenChange={setRedeemOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Canjear Recompensa</DialogTitle>
          </DialogHeader>
          {selectedTier && (
            <div className="space-y-4 mt-2">
              <div className="bg-emerald-50 rounded-xl p-4">
                <p className="font-semibold text-emerald-800">{selectedTier.discount}</p>
                <p className="text-sm text-emerald-600 mt-1">Costo: {selectedTier.points} puntos</p>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-stone-700">Dispensario</label>
                <Select value={dispensaryId} onValueChange={setDispensaryId}>
                  <SelectTrigger><SelectValue placeholder="Elegí un dispensario" /></SelectTrigger>
                  <SelectContent>
                    {dispensaries.map((d) => (
                      <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                onClick={() => redeemMutation.mutate()}
                disabled={!dispensaryId || redeemMutation.isPending}
                className="w-full bg-emerald-600 hover:bg-emerald-700 rounded-xl"
              >
                {redeemMutation.isPending ? "Canjeando..." : "Confirmar Canje"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* History */}
      <div>
        <h2 className="text-lg font-semibold text-stone-900 mb-4">Historial de Canjes</h2>
        {rewards.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-2xl border border-stone-200/60">
            <Gift className="w-12 h-12 text-stone-300 mx-auto mb-3" />
            <p className="text-stone-500 font-medium">No tenés canjes aún</p>
            <p className="text-sm text-stone-400 mt-1">Acumulá puntos comprando en dispensarios</p>
          </div>
        ) : (
          <div className="space-y-3">
            {rewards.map((r) => {
              const status = statusConfig[r.status] || statusConfig.pendiente;
              const StatusIcon = status.icon;
              return (
                <div key={r.id} className="bg-white rounded-2xl border border-stone-200/60 p-4 sm:p-5 flex items-center gap-4 shadow-sm">
                  <div className="w-11 h-11 bg-purple-50 rounded-xl flex items-center justify-center shrink-0">
                    <Gift className="w-5 h-5 text-purple-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-stone-800 text-sm">{r.discount_description}</p>
                    <p className="text-xs text-stone-400 mt-0.5">
                      {r.dispensary_name}
                      {r.created_date && ` · ${format(new Date(r.created_date), "d MMM yyyy", { locale: es })}`}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <Badge className={`${status.color} border-0 gap-1`}>
                      <StatusIcon className="w-3 h-3" /> {status.label}
                    </Badge>
                    <p className="text-xs text-stone-400 mt-1">-{r.points_redeemed} pts</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}