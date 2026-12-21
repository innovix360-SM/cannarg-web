import React from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Building2, Check, FileText, Loader2 } from "lucide-react";
import { buildContractText } from "@/lib/contracts";

export default function OngContractStep({ contractType, party, ong, onOngChange, accepted, onAcceptedChange }) {
  const { data: ongs = [], isLoading } = useQuery({
    queryKey: ["ongs-habilitadas"],
    queryFn: () => base44.entities.Dispensary.filter({ type: "ong", is_enabled: true }, "-created_date"),
  });

  const contractText = ong ? buildContractText({ contractType, party, ong }) : "";

  return (
    <div className="border-t border-stone-100 pt-5 space-y-3">
      <p className="text-sm font-semibold text-stone-700">Contrato con la ONG *</p>

      {isLoading ? (
        <div className="flex justify-center py-6">
          <Loader2 className="w-5 h-5 animate-spin text-stone-400" />
        </div>
      ) : ongs.length === 0 ? (
        <p className="text-sm text-amber-600 bg-amber-50 border border-amber-200 rounded-xl p-3">
          Todavía no hay ONGs habilitadas. El administrador debe aprobar una antes de poder firmar el contrato.
        </p>
      ) : (
        <div className="grid sm:grid-cols-2 gap-2">
          {ongs.map((o) => {
            const selected = ong?.id === o.id;
            return (
              <button
                key={o.id}
                type="button"
                onClick={() => { onOngChange(o); onAcceptedChange(false); }}
                className={`text-left rounded-2xl border-2 p-4 transition-all ${
                  selected ? "bg-emerald-50 border-emerald-400" : "bg-white border-stone-200 hover:border-stone-300"
                }`}
              >
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <p className="font-semibold text-stone-900 text-sm truncate">{o.name}</p>
                  {selected && <Check className="w-4 h-4 text-emerald-600 ml-auto shrink-0" />}
                </div>
                <p className="text-xs text-stone-500 mt-0.5">
                  {[o.city, o.province].filter(Boolean).join(", ") || "—"}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {ong && (
        <>
          <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 max-h-56 overflow-y-auto">
            <div className="flex items-center gap-2 mb-2 text-stone-700">
              <FileText className="w-4 h-4" />
              <p className="text-sm font-semibold">
                {contractType === "doctor_ong"
                  ? "Contrato de vinculación profesional"
                  : "Contrato de adhesión y cesión de metros"}
              </p>
            </div>
            <pre className="text-xs text-stone-600 whitespace-pre-wrap font-sans leading-relaxed">{contractText}</pre>
          </div>

          <label className="flex items-start gap-3 cursor-pointer">
            <div
              onClick={() => onAcceptedChange(!accepted)}
              className={`mt-0.5 w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-all ${
                accepted ? "bg-emerald-500 border-emerald-500" : "border-stone-300 bg-white"
              }`}
            >
              {accepted && <Check className="w-3 h-3 text-white" />}
            </div>
            <span className="text-sm text-stone-600 select-none">
              He leído y acepto el contrato. Al continuar se genera una firma hash del documento que queda vinculada a la ONG.
            </span>
          </label>
        </>
      )}
    </div>
  );
}