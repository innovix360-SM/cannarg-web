import React, { useState } from "react";
import { uploadFile } from "@/lib/uploadFile";

import { Upload, Check, Lock, Loader2, Image, AlertCircle } from "lucide-react";

export default function DocumentUpload({ label, currentUrl, onUpload, locked = false }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const { file_url } = await uploadFile(file);
      onUpload(file_url);
    } catch (err) {
      console.error("Error subiendo archivo:", err);
      setError("No se pudo subir el archivo. Intentá de nuevo.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium text-stone-700 flex items-center gap-1.5">
        {label}
        {locked && <Lock className="w-3.5 h-3.5 text-amber-500" />}
      </label>
      <div className="relative">
        {currentUrl ? (
          <div className="relative group rounded-xl overflow-hidden border border-stone-200 bg-stone-50">
            <img src={currentUrl} alt={label} className="w-full h-40 object-cover" />
            {!locked && (
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <label className="cursor-pointer px-4 py-2 bg-white rounded-lg text-sm font-medium text-stone-700 hover:bg-stone-50 transition-colors">
                  Cambiar
                  <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
                </label>
              </div>
            )}
            <div className={`absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center ${locked ? 'bg-amber-500' : 'bg-emerald-500'}`}>
              {locked
                ? <Lock className="w-3.5 h-3.5 text-white" />
                : <Check className="w-3.5 h-3.5 text-white" />
              }
            </div>
          </div>
        ) : locked ? (
          <div className="flex flex-col items-center justify-center h-40 rounded-xl border-2 border-dashed border-stone-200 bg-stone-50">
            <Lock className="w-8 h-8 text-stone-300 mb-2" />
            <span className="text-sm text-stone-400">Documento bloqueado</span>
          </div>
        ) : (
          <label className="cursor-pointer flex flex-col items-center justify-center h-40 rounded-xl border-2 border-dashed border-stone-300 bg-stone-50 hover:border-emerald-400 hover:bg-emerald-50/30 transition-all">
            {uploading ? (
              <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
            ) : (
              <>
                <Image className="w-8 h-8 text-stone-400 mb-2" />
                <span className="text-sm font-medium text-stone-500">Subir imagen</span>
                <span className="text-xs text-stone-400 mt-0.5">JPG, PNG hasta 5MB</span>
              </>
            )}
            <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
          </label>
        )}
      </div>
      {error && (
        <p className="flex items-center gap-1 text-xs text-red-500 mt-1">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
