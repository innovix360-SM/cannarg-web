import React from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { MapPin, ThumbsUp, ThumbsDown, Flower2, Droplets, Cookie } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const typeLabels = {
  cultivador: "Cultivador",
  ong: "ONG",
  dispensario: "Dispensario",
};

const typeColors = {
  cultivador: "bg-amber-100 text-amber-700",
  ong: "bg-blue-100 text-blue-700",
  dispensario: "bg-emerald-100 text-emerald-700",
};

const productIcons = {
  flores: Flower2,
  aceite: Droplets,
  comestibles: Cookie,
};

export default function DispensaryCard({ dispensary }) {
  const totalReviews = (dispensary.positive_reviews || 0) + (dispensary.negative_reviews || 0);
  const positivePercent = totalReviews > 0
    ? Math.round(((dispensary.positive_reviews || 0) / totalReviews) * 100)
    : 0;

  return (
    <Link
      to={createPageUrl("DispensaryDetail") + `?id=${dispensary.id}`}
      className="group bg-white rounded-2xl border border-stone-200/60 shadow-sm hover:shadow-lg hover:border-emerald-200 transition-all duration-300 overflow-hidden"
    >
      {/* Cover */}
      <div className="h-36 bg-gradient-to-br from-emerald-100 to-green-50 relative overflow-hidden">
        {dispensary.cover_url ? (
          <img src={dispensary.cover_url} alt="" className="w-full h-full object-cover" />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <Flower2 className="w-12 h-12 text-emerald-200" />
          </div>
        )}
        <Badge className={`absolute top-3 left-3 ${typeColors[dispensary.type]} border-0 text-xs font-medium`}>
          {typeLabels[dispensary.type]}
        </Badge>
      </div>

      <div className="p-5">
        <div className="flex items-start gap-3 mb-3">
          {dispensary.logo_url ? (
            <img src={dispensary.logo_url} alt="" className="w-11 h-11 rounded-xl object-cover border border-stone-100" />
          ) : (
            <div className="w-11 h-11 rounded-xl bg-emerald-50 flex items-center justify-center border border-emerald-100">
              <span className="text-lg font-bold text-emerald-600">{dispensary.name?.[0]}</span>
            </div>
          )}
          <div className="min-w-0">
            <h3 className="font-semibold text-stone-900 truncate group-hover:text-emerald-700 transition-colors">{dispensary.name}</h3>
            {dispensary.city && (
              <p className="flex items-center gap-1 text-xs text-stone-400 mt-0.5">
                <MapPin className="w-3 h-3" />
                {dispensary.city}, {dispensary.province}
              </p>
            )}
          </div>
        </div>

        {/* Products */}
        <div className="flex gap-2 mb-3">
          {dispensary.products_available?.map((p) => {
            const Icon = productIcons[p];
            return (
              <span key={p} className="flex items-center gap-1 text-xs bg-stone-50 text-stone-600 px-2.5 py-1 rounded-lg">
                {Icon && <Icon className="w-3 h-3" />}
                {p.charAt(0).toUpperCase() + p.slice(1)}
              </span>
            );
          })}
        </div>

        {/* Rating */}
        {totalReviews > 0 && (
          <div className="flex items-center gap-3 text-xs text-stone-500">
            <span className="flex items-center gap-1">
              <ThumbsUp className="w-3.5 h-3.5 text-emerald-500" />
              {dispensary.positive_reviews || 0}
            </span>
            <span className="flex items-center gap-1">
              <ThumbsDown className="w-3.5 h-3.5 text-red-400" />
              {dispensary.negative_reviews || 0}
            </span>
            <span className="text-stone-300">•</span>
            <span className={positivePercent >= 70 ? "text-emerald-600 font-medium" : positivePercent >= 40 ? "text-amber-600 font-medium" : "text-red-500 font-medium"}>
              {positivePercent}% positivo
            </span>
          </div>
        )}
      </div>
    </Link>
  );
}