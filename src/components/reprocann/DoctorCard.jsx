import React from "react";
import { Link } from "react-router-dom";
import { MapPin, BadgeCheck, Stethoscope } from "lucide-react";

export default function DoctorCard({ doctor, onAction, actionLabel = "Solicitar consulta" }) {
  return (
    <div className="bg-white rounded-2xl border border-stone-100 shadow-sm hover:shadow-md transition-shadow overflow-hidden flex flex-col">
      <div className="p-5 flex items-start gap-4">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-100 to-green-200 flex items-center justify-center shrink-0 overflow-hidden">
          {doctor.photo_url ? (
            <img src={doctor.photo_url} alt={doctor.full_name} className="w-full h-full object-cover" />
          ) : (
            <Stethoscope className="w-7 h-7 text-emerald-600" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3 className="font-semibold text-stone-900 truncate">{doctor.full_name}</h3>
            {doctor.is_verified && (
              <BadgeCheck className="w-4 h-4 text-emerald-500 shrink-0" />
            )}
          </div>
          <p className="text-sm text-emerald-600 font-medium">{doctor.specialty || "Medicina"}</p>
          <p className="text-xs text-stone-400 mt-0.5">Mat. {doctor.matricula}</p>
        </div>
      </div>

      {doctor.bio && (
        <p className="px-5 text-sm text-stone-500 line-clamp-2">{doctor.bio}</p>
      )}

      <div className="p-5 pt-3 mt-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-1 text-xs text-stone-500 min-w-0">
          <MapPin className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{[doctor.city, doctor.province].filter(Boolean).join(", ") || "—"}</span>
        </div>
        {onAction ? (
          <button
            onClick={onAction}
            className="shrink-0 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition-colors"
          >
            {actionLabel}
          </button>
        ) : (
          <Link
            to={`/RequestReprocann?doctor_id=${doctor.id}`}
            className="shrink-0 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition-colors"
          >
            {actionLabel}
          </Link>
        )}
      </div>
    </div>
  );
}