import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { entities } from "@/api/entities";
import { useAuth } from "@/lib/AuthContext";
import { Search, Stethoscope, MapPin } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import DoctorCard from "@/components/reprocann/DoctorCard";
import { PROVINCES, SPECIALTIES } from "@/lib/reprocannStatus";
import { useNavigate } from "react-router-dom";

export default function Doctors() {
  const [search, setSearch] = useState("");
  const [province, setProvince] = useState("all");
  const [specialty, setSpecialty] = useState("all");
  const navigate = useNavigate();

  const { data: doctors = [], isLoading } = useQuery({
    queryKey: ["doctors", "verified"],
    queryFn: () => entities.Doctor.filter({ is_verified: true }),
  });

  const filtered = doctors.filter((d) => {
    const matchSearch =
      !search ||
      d.full_name?.toLowerCase().includes(search.toLowerCase()) ||
      d.specialty?.toLowerCase().includes(search.toLowerCase());
    const matchProvince = province === "all" || d.province === province;
    const matchSpecialty = specialty === "all" || d.specialty === specialty;
    return matchSearch && matchProvince && matchSpecialty;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Médicos REPROCANN</h1>
        <p className="text-stone-500 text-sm mt-1">
          Profesionales verificados para emitir tu certificado
        </p>
      </div>

      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
        <Input
          placeholder="Buscar por nombre o especialidad..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-11 h-12 rounded-xl bg-white border-stone-200"
        />
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <select
          value={province}
          onChange={(e) => setProvince(e.target.value)}
          className="h-10 rounded-xl border border-stone-200 bg-white px-3 text-sm flex-1"
        >
          <option value="all">Todas las provincias</option>
          {PROVINCES.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
        <select
          value={specialty}
          onChange={(e) => setSpecialty(e.target.value)}
          className="h-10 rounded-xl border border-stone-200 bg-white px-3 text-sm flex-1"
        >
          <option value="all">Todas las especialidades</option>
          {SPECIALTIES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white rounded-2xl h-56 animate-pulse border border-stone-100" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16">
          <Stethoscope className="w-12 h-12 text-stone-300 mx-auto mb-3" />
          <p className="text-stone-500 font-medium">No se encontraron médicos</p>
          <p className="text-sm text-stone-400 mt-1">Probá con otros filtros</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((d) => (
            <DoctorCard key={d.id} doctor={d} onAction={() => navigate(`/RequestReprocann?doctor_id=${d.id}`)} />
          ))}
        </div>
      )}
    </div>
  );
}