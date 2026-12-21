import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { entities } from "@/api/entities";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Save, DollarSign, Wallet } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

const FIELDS = [
  { key: "consultation_price_ars", label: "Precio de consulta (ARS)", icon: DollarSign, type: "number" },
  { key: "consultation_price_usdt", label: "Precio de consulta (USDT)", icon: DollarSign, type: "number" },
  { key: "usdt_wallet_address", label: "Dirección de wallet USDT", icon: Wallet, type: "text" },
];

export default function AdminConfig() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [values, setValues] = useState({});

  useEffect(() => {
    base44.auth.me().then((u) => {
      setUser(u);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const { data: configs = [], isLoading } = useQuery({
    queryKey: ["appConfig"],
    queryFn: () => entities.AppConfig.list(),
  });

  useEffect(() => {
    const map = {};
    configs.forEach((c) => { map[c.key] = c; });
    setValues(map);
  }, [configs]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const updates = FIELDS.map((f) => {
        const c = values[f.key];
        if (!c) return null;
        return entities.AppConfig.update(c.id, { value: String(c.value ?? "") });
      }).filter(Boolean);
      await Promise.all(updates);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["appConfig"] });
      toast({ title: "Configuración guardada", variant: "success" });
    },
    onError: () => toast({ title: "Error al guardar", variant: "destructive" }),
  });

  if (loading) {
    return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-stone-400" /></div>;
  }

  if (user?.role !== "admin") {
    return <p className="text-stone-500 text-center py-16">Acceso restringido a administradores.</p>;
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Configuración general</h1>
        <p className="text-stone-500 text-sm mt-1">Parámetros de la plataforma REPROCANN</p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-stone-400" /></div>
      ) : (
        <div className="bg-white rounded-2xl border border-stone-100 p-6 space-y-5">
          {FIELDS.map((f) => {
            const c = values[f.key];
            return (
              <div key={f.key}>
                <label className="text-sm font-semibold text-stone-700 flex items-center gap-2">
                  <f.icon className="w-4 h-4 text-emerald-600" />
                  {f.label}
                </label>
                <p className="text-xs text-stone-400 mb-2">{c?.description}</p>
                <Input
                  type={f.type}
                  value={c?.value ?? ""}
                  onChange={(e) => setValues((v) => ({ ...v, [f.key]: { ...c, value: e.target.value } }))}
                  className="mt-1"
                />
              </div>
            );
          })}
        </div>
      )}

      <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending} className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-base font-semibold">
        {saveMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
        Guardar cambios
      </Button>
    </div>
  );
}