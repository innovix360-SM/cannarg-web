import React from "react";
import { ADMISSION_STATUSES } from "@/lib/reprocannStatus";

export default function AdmissionStatusBadge({ status }) {
  const config = ADMISSION_STATUSES[status] || ADMISSION_STATUSES.pending_assignment;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${config.bg} ${config.text} ${config.border}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
      {config.label}
    </span>
  );
}