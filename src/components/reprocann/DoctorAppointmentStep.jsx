import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Calendar, Check, Loader2, Stethoscope } from "lucide-react";
import { nextAvailableSlot, formatSlot } from "@/lib/appointments";

export default function DoctorAppointmentStep({ selection, onSelect }) {
  const [loadingSlot, setLoadingSlot] = useState(false);

  const { data: doctors = [], isLoading } = useQuery({
    queryKey: ["doctores-verificados"],
    queryFn: () => base44.entities.Doctor.filter({ is_verified: true }, "-created_date"),
  });

  const choose = async (doc) => {
    setLoadingSlot(true);
    const slot = await nextAvailableSlot(doc.id);
    onSelect({ doctor: doc, slot });
    setLoadingSlot(false);
  };

  return (
    <div className="border-t border-stone-100 pt-5 space-y-3">
      <p className="text-sm font-semibold text-stone-700">Turno con el médico *</p>
      <p className="text-xs text-stone-500">
        Al elegir un profesional se te asigna automáticamente el primer horario disponible.
      </p>

      {isLoading ? (
        <div className="flex justify-center py-6">
          <Loader2 className="w-5 h-5 animate-spin text-stone-400" />
        </div>
      ) : doctors.length === 0 ? (
        <p className="text-sm text-amber-600 bg-amber-50 border border-amber-200 rounded-xl p-3">
          Todavía no hay médicos verificados. El administrador debe aprobar uno para poder asignarte un turno.
        </p>
      ) : (
        <div className="grid sm:grid-cols-2 gap-2">
          {doctors.map((doc) => {
            const selected = selection?.doctor?.id === doc.id;
            return (
              <button
                key={doc.id}
                type="button"
                disabled={loadingSlot}
                onClick={() => choose(doc)}
                className={`text-left rounded-2xl border-2 p-4 transition-all disabled:opacity-60 ${
                  selected ? "bg-emerald-50 border-emerald-400" : "bg-white border-stone-200 hover:border-stone-300"
                }`}
              >
                <div className="flex items-center gap-2">
                  <Stethoscope className="w-4 h-4 text-emerald-600 shrink-0" />
                  <p className="font-semibold text-stone-900 text-sm truncate">{doc.full_name}</p>
                  {selected && <Check className="w-4 h-4 text-emerald-600 ml-auto shrink-0" />}
                </div>
                <p className="text-xs text-stone-500 mt-0.5">{doc.specialty || "Médico"} · Mat. {doc.matricula}</p>
                {doc.consultation_price ? (
                  <p className="text-xs font-medium text-emerald-700 mt-1">
                    ${doc.consultation_price.toLocaleString("es-AR")}
                  </p>
                ) : null}
              </button>
            );
          })}
        </div>
      )}

      {loadingSlot && (
        <p className="text-xs text-stone-500 flex items-center gap-1.5">
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Buscando el primer horario disponible…
        </p>
      )}

      {selection?.slot && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 flex items-center gap-2">
          <Calendar className="w-4 h-4 text-blue-600 shrink-0" />
          <p className="text-sm text-blue-800">
            Turno asignado: <span className="font-semibold">{formatSlot(selection.slot)}</span>
          </p>
        </div>
      )}

      {selection && !selection.slot && !loadingSlot && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl p-3">
          No hay horarios disponibles con este profesional. Probá con otro.
        </p>
      )}
    </div>
  );
}