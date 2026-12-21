import React from "react";
import { ThumbsUp, ThumbsDown } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";

export default function ReviewItem({ review }) {
  const isPositive = review.type === "positiva";

  return (
    <div className="flex gap-3 py-4 border-b border-stone-100 last:border-0">
      <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
        isPositive ? "bg-emerald-50" : "bg-red-50"
      }`}>
        {isPositive ? (
          <ThumbsUp className="w-4 h-4 text-emerald-500" />
        ) : (
          <ThumbsDown className="w-4 h-4 text-red-400" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-sm font-medium text-stone-800">{review.patient_name || "Paciente"}</span>
          <span className="text-xs text-stone-400">
            {review.created_date && format(new Date(review.created_date), "d MMM yyyy", { locale: es })}
          </span>
        </div>
        {review.comment && (
          <p className="text-sm text-stone-600 leading-relaxed">{review.comment}</p>
        )}
      </div>
    </div>
  );
}