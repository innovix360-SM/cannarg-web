import React from "react";
import { REQUEST_STATUSES } from "@/lib/reprocannStatus";

export default function RequestStatusBadge({ status, className = "" }) {
  const cfg = REQUEST_STATUSES[status] || REQUEST_STATUSES.pending_payment;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${cfg.bg} ${cfg.text} ${cfg.border} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}