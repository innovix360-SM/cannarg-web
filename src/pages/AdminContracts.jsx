import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { entities } from "@/api/entities";
import { useAuth } from "@/lib/AuthContext";
import { Shield, FileSignature, ClipboardCheck, Download, AlertCircle, Loader2 } from "lucide-react";
import AdminPasswordGate from "@/components/admin/AdminPasswordGate";
import PendingApprovals from "@/components/admin/PendingApprovals";
import ContractList from "@/components/admin/ContractList";
import { CONTRACT_TYPE_LABELS } from "@/lib/contracts";
import { downloadCsv } from "@/lib/downloads";

export default function AdminContracts() {
  const [user, setUser] = useState(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [tab, setTab] = useState("approvals");

  useEffect(() => {
    base44.auth.me()
      .then(setUser)
      .catch(() => {})
      .finally(() => setLoadingUser(false));
  }, []);

  const { data: contracts = [], isLoading: loadingContracts } = useQuery({
    queryKey: ["admin-contracts"],
    queryFn: () => entities.Contract.list("-created_date"),
    enabled: user?.role === "admin",
  });

  const handleExportAll = () => {
    downloadCsv(
      `cannarg_contratos_${new Date().toISOString().slice(0, 10)}.csv`,
      ["Tipo", "Firmante", "Email", "ONG", "Hash del documento", "Firma ECDSA", "Firma del servidor", "Transacción Solana", "Fecha de firma", "Estado"],
      contracts.map((c) => [
        CONTRACT_TYPE_LABELS[c.contract_type] || c.contract_type,
        c.party_name,
        c.party_email,
        c.ong_name,
        c.document_hash,
        c.signature,
        c.server_signature,
        c.solana_tx_id,
        c.signed_at ? new Date(c.signed_at).toLocaleString("es-AR") : "",
        c.status,
      ])
    );
  };

  if (loadingUser) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (user?.role !== "admin") {
    return (
      <div className="text-center py-20">
        <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-3" />
        <h2 className="text-lg font-semibold text-stone-800">Acceso restringido</h2>
        <p className="text-stone-500 text-sm mt-1">Solo los administradores pueden acceder a este panel.</p>
      </div>
    );
  }

  const tabs = [
    { key: "approvals", label: "Altas de usuarios", icon: ClipboardCheck, count: null },
    { key: "contracts", label: "Contratos firmados", icon: FileSignature, count: contracts.length },
  ];

  return (
    <AdminPasswordGate>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-emerald-50 rounded-xl flex items-center justify-center">
              <Shield className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-stone-900">Altas y contratos</h1>
              <p className="text-stone-500 text-sm">Verificación de usuarios y contratos firmados</p>
            </div>
          </div>
          <button
            onClick={handleExportAll}
            disabled={contracts.length === 0}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-medium"
          >
            <Download className="w-4 h-4" /> Descargar todo (CSV)
          </button>
        </div>

        <div className="flex gap-1 bg-stone-100 rounded-xl p-1 flex-wrap">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  tab === t.key ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-700"
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
                {t.count > 0 && (
                  <span className="bg-emerald-600 text-white text-xs rounded-full px-1.5 py-0.5 font-semibold">{t.count}</span>
                )}
              </button>
            );
          })}
        </div>

        {tab === "approvals" && <PendingApprovals />}

        {tab === "contracts" && (
          loadingContracts ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-6 h-6 animate-spin text-stone-400" />
            </div>
          ) : (
            <ContractList contracts={contracts} />
          )
        )}
      </div>
    </AdminPasswordGate>
  );
}