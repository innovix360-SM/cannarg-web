import React, { useState } from "react";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { isAdminUnlocked, unlockAdmin } from "@/lib/adminAccess";

export default function AdminPasswordGate({ children }) {
  const [unlocked, setUnlocked] = useState(isAdminUnlocked());
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  if (unlocked) return children;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (unlockAdmin(password)) {
      setError("");
      setUnlocked(true);
    } else {
      setError("Contraseña incorrecta");
    }
  };

  return (
    <div className="max-w-sm mx-auto py-16">
      <Card className="border-stone-200 shadow-sm">
        <CardContent className="p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-stone-900 rounded-xl flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-stone-900">Acceso restringido</h2>
              <p className="text-sm text-stone-500">Ingresá la contraseña de administrador</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Contraseña"
              autoFocus
            />
            {error && <p className="text-sm text-red-500">{error}</p>}
            <Button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700 text-white">
              Ingresar
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}