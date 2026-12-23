import React, { useState } from "react";
import { getSignedUrl } from "@/lib/uploadFile";

import { ExternalLink, Loader2 } from "lucide-react";

// Abre un archivo privado generando una URL firmada temporal.
export default function DocumentLink({ fileUri, label = "Ver documento", className = "" }) {
  const [opening, setOpening] = useState(false);

  const handleOpen = async () => {
    setOpening(true);
    try {
      const { signed_url } = await getSignedUrl(fileUri);
      window.open(signed_url, "_blank", "noopener");
    } finally {
      setOpening(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleOpen}
      disabled={opening}
      className={`inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 hover:underline disabled:opacity-50 ${className}`}
    >
      {opening ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ExternalLink className="w-3.5 h-3.5" />}
      {label}
    </button>
  );
}