import React from "react";
import { Download, ExternalLink, FileSignature } from "lucide-react";
import { CONTRACT_TYPE_LABELS, buildContractFile } from "@/lib/contracts";
import { truncateHash } from "@/lib/reprocannCrypto";
import { downloadBlob } from "@/lib/downloads";

export default function ContractList({ contracts }) {
  if (contracts.length === 0) {
    return (
      <div className="text-center py-14 bg-white rounded-2xl border border-stone-200/60">
        <FileSignature className="w-10 h-10 text-stone-300 mx-auto mb-3" />
        <p className="text-stone-500 font-medium">Todavía no hay contratos firmados</p>
      </div>
    );
  }

  const groups = contracts.reduce((acc, c) => {
    const key = c.party_id || c.party_email || c.id;
    if (!acc[key]) acc[key] = { name: c.party_name, email: c.party_email, items: [] };
    acc[key].items.push(c);
    return acc;
  }, {});

  return (
    <div className="space-y-4">
      {Object.entries(groups).map(([key, group]) => (
        <div key={key} className="bg-white rounded-2xl border border-stone-200/60 p-5 shadow-sm space-y-3">
          <div>
            <p className="font-semibold text-stone-900">{group.name}</p>
            {group.email && <p className="text-xs text-stone-400">{group.email}</p>}
          </div>

          {group.items.map((c) => (
            <div key={c.id} className="rounded-xl border border-stone-100 bg-stone-50/60 p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                  {CONTRACT_TYPE_LABELS[c.contract_type] || c.contract_type}
                </span>
                <span className="text-xs text-stone-400">
                  {c.signed_at
                    ? new Date(c.signed_at).toLocaleString("es-AR", { dateStyle: "long", timeStyle: "short" })
                    : "—"}
                </span>
              </div>

              <p className="text-sm text-stone-600">
                ONG: <span className="font-medium text-stone-800">{c.ong_name}</span>
              </p>

              {c.document_hash && (
                <p className="font-mono text-[11px] text-stone-500 break-all">
                  Hash: {truncateHash(c.document_hash, 24, 16)}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  onClick={() =>
                    downloadBlob(
                      `contrato_${c.contract_type}_${(c.party_name || "firmante").replace(/\s+/g, "_")}.txt`,
                      buildContractFile(c),
                      "text/plain;charset=utf-8;"
                    )
                  }
                  className="inline-flex items-center gap-1.5 text-sm text-emerald-700 hover:underline font-medium"
                >
                  <Download className="w-3.5 h-3.5" /> Descargar contrato firmado
                </button>
                {c.solana_tx_id && (
                  <a
                    href={`https://solscan.io/tx/${c.solana_tx_id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
                  >
                    <ExternalLink className="w-3 h-3" /> Ver en Solana
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}