import React, { useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { MapPin, Navigation } from "lucide-react";
import { Button } from "@/components/ui/button";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

// Fix default marker icons for Leaflet with bundlers
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

const typeColors = {
  dispensario: "#10b981",
  cultivador: "#84cc16",
  ong: "#6366f1",
};

function createColoredIcon(color) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 36" width="24" height="36">
    <path d="M12 0C5.373 0 0 5.373 0 12c0 9 12 24 12 24S24 21 24 12C24 5.373 18.627 0 12 0z" fill="${color}" stroke="white" stroke-width="1.5"/>
    <circle cx="12" cy="12" r="5" fill="white"/>
  </svg>`;
  return L.divIcon({
    html: svg,
    className: "",
    iconSize: [24, 36],
    iconAnchor: [12, 36],
    popupAnchor: [0, -36],
  });
}

function RecenterMap({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center) map.setView(center, 12);
  }, [center, map]);
  return null;
}

export default function DispensaryMap({ dispensaries }) {
  const [userLocation, setUserLocation] = useState(null);
  const [locating, setLocating] = useState(false);
  const [mapCenter, setMapCenter] = useState([-34.6037, -58.3816]); // Buenos Aires default

  const handleLocate = () => {
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = [pos.coords.latitude, pos.coords.longitude];
        setUserLocation(coords);
        setMapCenter(coords);
        setLocating(false);
      },
      () => setLocating(false)
    );
  };

  // Only show dispensaries that have coordinates (lat/lng)
  const mappable = dispensaries.filter((d) => d.lat && d.lng);

  const userIcon = L.divIcon({
    html: `<div style="width:16px;height:16px;background:#3b82f6;border:3px solid white;border-radius:50%;box-shadow:0 0 0 3px rgba(59,130,246,0.3)"></div>`,
    className: "",
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });

  return (
    <div className="relative rounded-2xl overflow-hidden border border-stone-200/60 shadow-sm" style={{ height: 480 }}>
      {/* Locate button */}
      <div className="absolute top-3 right-3 z-[1000]">
        <Button
          size="sm"
          onClick={handleLocate}
          disabled={locating}
          className="bg-white text-stone-700 hover:bg-stone-50 border border-stone-200 shadow-md gap-2 rounded-xl"
          variant="outline"
        >
          <Navigation className="w-4 h-4 text-emerald-600" />
          {locating ? "Buscando..." : "Mi ubicación"}
        </Button>
      </div>

      {/* Legend */}
      <div className="absolute bottom-3 left-3 z-[1000] bg-white/90 backdrop-blur-sm rounded-xl border border-stone-200 p-2.5 shadow-md flex flex-col gap-1.5 text-xs">
        {Object.entries(typeColors).map(([type, color]) => (
          <div key={type} className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: color }} />
            <span className="capitalize text-stone-600">{type}</span>
          </div>
        ))}
      </div>

      {mappable.length === 0 && (
        <div className="absolute inset-0 z-[500] flex flex-col items-center justify-center bg-stone-50/80 gap-3">
          <MapPin className="w-10 h-10 text-stone-300" />
          <p className="text-stone-500 font-medium text-sm">
            Los dispensarios aún no tienen coordenadas cargadas
          </p>
        </div>
      )}

      <MapContainer
        center={mapCenter}
        zoom={11}
        style={{ height: "100%", width: "100%" }}
        zoomControl={true}
      >
        <RecenterMap center={mapCenter} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* User location marker */}
        {userLocation && (
          <Marker position={userLocation} icon={userIcon}>
            <Popup>
              <span className="text-sm font-medium text-blue-600">Tu ubicación</span>
            </Popup>
          </Marker>
        )}

        {/* Dispensary markers */}
        {mappable.map((d) => (
          <Marker
            key={d.id}
            position={[d.lat, d.lng]}
            icon={createColoredIcon(typeColors[d.type] || "#10b981")}
          >
            <Popup maxWidth={220}>
              <div className="space-y-1.5">
                <p className="font-semibold text-stone-900 text-sm">{d.name}</p>
                <p className="text-xs text-stone-500 capitalize">{d.type}</p>
                {d.city && <p className="text-xs text-stone-500">{d.city}, {d.province}</p>}
                {d.products_available?.length > 0 && (
                  <p className="text-xs text-emerald-600">{d.products_available.join(", ")}</p>
                )}
                <Link
                  to={createPageUrl("DispensaryDetail") + `?id=${d.id}`}
                  className="block mt-2 text-xs font-medium text-emerald-700 hover:underline"
                >
                  Ver detalle →
                </Link>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}