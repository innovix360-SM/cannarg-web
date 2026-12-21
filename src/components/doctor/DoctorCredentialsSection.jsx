import React from "react";
import { FileBadge2, BadgeCheck, Clock, AlertCircle } from "lucide-react";
import CredentialUpload from "./CredentialUpload";

const STATUS = {
  verified: { label: "Documentación validada", className: "bg-emerald-100 text-emerald-700", Icon: BadgeCheck },
  pending: { label: "Pendiente de validación", className: "bg-amber-100 text-amber-700", Icon: Clock },
  incomplete: { label: "Documentación incompleta", className: "bg-red-50 text-red-600", Icon: AlertCircle },
};

export default function DoctorCredentialsSection({ degreeUrl, diplomaUrl, onDegreeChange, onDiplomaChange, verified }) {
  const complete = Boolean(degreeUrl && diplomaUrl);
  const status = verified ? STATUS.verified : complete ? STATUS.pending : STATUS.incomplete;
  const StatusIcon = status.Icon;

  return (
    <div className="bg-white rounded-2xl border border-stone-100 p-5 space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <FileBadge2 className="w-4 h-4 text-emerald-600 shrink-0" />
        <p className="text-sm font-semibold text-stone-700">Título y diploma de especialidad</p>
        <span className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full ml-auto ${status.className}`}>
          <StatusIcon className="w-3.5 h-3.5" />
          {status.label}
        </span>
      </div>

      <p className="text-xs text-stone-500">
        Subí tu título de médico y el diploma de la especialidad relacionada con tratamientos con cannabis.
        El equipo administrador valida ambos documentos antes de habilitar tu perfil.
      </p>

      <div className="grid sm:grid-cols-2 gap-4">
        <CredentialUpload label="Título de médico" fileUri={degreeUrl} onUpload={onDegreeChange} />
        <CredentialUpload label="Diploma de especialidad en cannabis" fileUri={diplomaUrl} onUpload={onDiplomaChange} />
      </div>
    </div>
  );
}