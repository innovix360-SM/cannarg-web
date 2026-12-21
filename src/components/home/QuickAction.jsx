import React from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { ChevronRight } from "lucide-react";

export default function QuickAction({ icon: Icon, label, description, page, color }) {
  return (
    <Link
      to={createPageUrl(page)}
      className="group flex items-center gap-4 p-4 bg-white rounded-2xl border border-stone-200/60 shadow-sm hover:shadow-md hover:border-emerald-200 transition-all duration-300"
    >
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${color}`}>
        <Icon className="w-5 h-5 text-white" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-stone-900 text-sm">{label}</p>
        <p className="text-xs text-stone-400 truncate">{description}</p>
      </div>
      <ChevronRight className="w-4 h-4 text-stone-300 group-hover:text-emerald-500 transition-colors shrink-0" />
    </Link>
  );
}