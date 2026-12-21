import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ShoppingCart, Flower2, Droplets, Cookie } from "lucide-react";
import { toast } from "sonner";

export default function OrderForm({ dispensary, patient, onSuccess }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    product_type: "flores",
    product_name: "",
    quantity: 1,
    unit: "gramos",
    notes: "",
  });

  const handleSubmit = async () => {
    if (!form.product_name.trim()) {
      toast.error("Indicá el nombre del producto");
      return;
    }
    setLoading(true);
    await base44.entities.Order.create({
      patient_id: patient.id,
      patient_name: patient.full_name,
      patient_email: patient.email,
      dispensary_id: dispensary.id,
      dispensary_name: dispensary.name,
      ...form,
      status: "pendiente",
    });
    setLoading(false);
    setOpen(false);
    setForm({ product_type: "flores", product_name: "", quantity: 1, unit: "gramos", notes: "" });
    toast.success("Pedido enviado al dispensario");
    onSuccess?.();
  };

  if (!open) {
    return (
      <Button
        onClick={() => setOpen(true)}
        className="bg-emerald-600 hover:bg-emerald-700 rounded-xl gap-2"
      >
        <ShoppingCart className="w-4 h-4" /> Hacer Pedido
      </Button>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-stone-900">Nuevo Pedido</h2>
          <p className="text-sm text-stone-500">{dispensary.name}</p>
        </div>

        <Select value={form.product_type} onValueChange={(v) => setForm({ ...form, product_type: v })}>
          <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="flores"><span className="flex items-center gap-2"><Flower2 className="w-4 h-4 text-green-600" />Flores</span></SelectItem>
            <SelectItem value="aceite"><span className="flex items-center gap-2"><Droplets className="w-4 h-4 text-amber-600" />Aceite</span></SelectItem>
            <SelectItem value="comestibles"><span className="flex items-center gap-2"><Cookie className="w-4 h-4 text-purple-600" />Comestibles</span></SelectItem>
          </SelectContent>
        </Select>

        <Input
          placeholder="Nombre del producto *"
          value={form.product_name}
          onChange={(e) => setForm({ ...form, product_name: e.target.value })}
          className="rounded-xl"
        />

        <div className="grid grid-cols-2 gap-3">
          <Input
            type="number"
            min={1}
            placeholder="Cantidad"
            value={form.quantity}
            onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
            className="rounded-xl"
          />
          <Select value={form.unit} onValueChange={(v) => setForm({ ...form, unit: v })}>
            <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="gramos">Gramos</SelectItem>
              <SelectItem value="ml">ML</SelectItem>
              <SelectItem value="unidades">Unidades</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Textarea
          placeholder="Notas adicionales (opcional)"
          value={form.notes}
          onChange={(e) => setForm({ ...form, notes: e.target.value })}
          className="rounded-xl text-sm"
          rows={3}
        />

        <div className="flex gap-2 pt-1">
          <Button variant="outline" className="flex-1 rounded-xl" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button
            className="flex-1 bg-emerald-600 hover:bg-emerald-700 rounded-xl"
            onClick={handleSubmit}
            disabled={loading}
          >
            {loading ? "Enviando..." : "Enviar Pedido"}
          </Button>
        </div>
      </div>
    </div>
  );
}