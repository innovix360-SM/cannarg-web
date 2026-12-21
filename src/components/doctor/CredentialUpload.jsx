import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Upload, Loader2, FileText, AlertCircle } from "lucide-react";
import DocumentLink from "./DocumentLink";

const ACCEPTED_TYPES = ["application/pdf", "image/jpeg", "image/png"];
const MAX_SIZE_MB = 10;

export default function CredentialUpload({ label, fileUri, onUpload }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError("Formato no válido: subí un PDF, JPG o PNG.");
      return;
    }
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      setError(`El archivo supera los ${MAX_SIZE_MB} MB.`);
      return;
    }

    setUploading(true);
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      onUpload(file_uri);
    } catch {
      setError("No se pudo subir el archivo. Intentá nuevamente.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-stone-700">{label}</p>

      {fileUri ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5 text-emerald-600" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-emerald-800">Documento cargado</p>
              <p className="text-xs text-emerald-700/80">Formato y tamaño válidos</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <DocumentLink fileUri={fileUri} />
            <label className="cursor-pointer text-sm font-medium text-stone-500 hover:text-stone-800">
              Reemplazar
              <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden" onChange={handleFile} disabled={uploading} />
            </label>
          </div>
        </div>
      ) : (
        <label className="cursor-pointer flex flex-col items-center justify-center h-32 rounded-xl border-2 border-dashed border-stone-300 bg-stone-50 hover:border-emerald-400 hover:bg-emerald-50/30 transition-all">
          {uploading ? (
            <Loader2 className="w-7 h-7 text-emerald-500 animate-spin" />
          ) : (
            <>
              <Upload className="w-6 h-6 text-stone-400 mb-1.5" />
              <span className="text-sm font-medium text-stone-500">Subir documento</span>
              <span className="text-xs text-stone-400 mt-0.5">PDF, JPG o PNG hasta {MAX_SIZE_MB} MB</span>
            </>
          )}
          <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden" onChange={handleFile} disabled={uploading} />
        </label>
      )}

      {error && (
        <p className="text-xs text-red-600 flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}