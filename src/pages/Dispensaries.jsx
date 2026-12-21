import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { entities } from "@/api/entities";
import { useAuth } from "@/lib/AuthContext";
import { Search, Flower2, Droplets, Cookie, Store, Map, List } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import DispensaryCard from "../components/dispensary/DispensaryCard";
import DispensaryMap from "../components/dispensary/DispensaryMap";

const typeFilters = [
  { value: "all", label: "Todos", icon: Store },
  { value: "dispensario", label: "Dispensarios", icon: Store },
  { value: "cultivador", label: "Cultivadores", icon: Flower2 },
  { value: "ong", label: "ONGs", icon: Store },
];

const productFilters = [
  { value: "flores", label: "Flores", icon: Flower2 },
  { value: "aceite", label: "Aceite", icon: Droplets },
  { value: "comestibles", label: "Comestibles", icon: Cookie },
];

export default function Dispensaries() {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [productFilter, setProductFilter] = useState(null);
  const [viewMode, setViewMode] = useState("list"); // "list" | "map"

  const { data: dispensaries = [], isLoading } = useQuery({
    queryKey: ["dispensaries"],
    queryFn: () => entities.Dispensary.filter({ is_enabled: true }),
  });

  const filtered = dispensaries.filter((d) => {
    const matchSearch = !search || d.name?.toLowerCase().includes(search.toLowerCase()) || d.city?.toLowerCase().includes(search.toLowerCase());
    const matchType = typeFilter === "all" || d.type === typeFilter;
    const matchProduct = !productFilter || d.products_available?.includes(productFilter);
    return matchSearch && matchType && matchProduct;
  });

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Dispensarios</h1>
          <p className="text-stone-500 text-sm mt-1">Encontrá tu dispensario de confianza</p>
        </div>
        <div className="flex items-center bg-white border border-stone-200 rounded-xl p-1 gap-1 shadow-sm">
          <button
            onClick={() => setViewMode("list")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${viewMode === "list" ? "bg-emerald-600 text-white shadow-sm" : "text-stone-500 hover:text-stone-700"}`}
          >
            <List className="w-4 h-4" /> Lista
          </button>
          <button
            onClick={() => setViewMode("map")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${viewMode === "map" ? "bg-emerald-600 text-white shadow-sm" : "text-stone-500 hover:text-stone-700"}`}
          >
            <Map className="w-4 h-4" /> Mapa
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
        <Input
          placeholder="Buscar por nombre o ciudad..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-11 h-12 rounded-xl bg-white border-stone-200"
        />
      </div>

      {/* Filters */}
      <div className="space-y-3">
        <div className="flex gap-2 flex-wrap">
          {typeFilters.map((f) => (
            <Button
              key={f.value}
              variant={typeFilter === f.value ? "default" : "outline"}
              size="sm"
              onClick={() => setTypeFilter(f.value)}
              className={`rounded-xl gap-1.5 ${typeFilter === f.value ? "bg-emerald-600 hover:bg-emerald-700" : ""}`}
            >
              <f.icon className="w-3.5 h-3.5" />
              {f.label}
            </Button>
          ))}
        </div>
        <div className="flex gap-2 flex-wrap">
          {productFilters.map((f) => (
            <Button
              key={f.value}
              variant={productFilter === f.value ? "default" : "outline"}
              size="sm"
              onClick={() => setProductFilter(productFilter === f.value ? null : f.value)}
              className={`rounded-xl gap-1.5 ${productFilter === f.value ? "bg-emerald-600 hover:bg-emerald-700" : ""}`}
            >
              <f.icon className="w-3.5 h-3.5" />
              {f.label}
            </Button>
          ))}
        </div>
      </div>

      {/* Results */}
      {viewMode === "map" ? (
        <DispensaryMap dispensaries={filtered} />
      ) : isLoading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white rounded-2xl h-64 animate-pulse border border-stone-100" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16">
          <Store className="w-12 h-12 text-stone-300 mx-auto mb-3" />
          <p className="text-stone-500 font-medium">No se encontraron dispensarios</p>
          <p className="text-sm text-stone-400 mt-1">Intentá con otros filtros</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((d) => (
            <DispensaryCard key={d.id} dispensary={d} />
          ))}
        </div>
      )}
    </div>
  );
}