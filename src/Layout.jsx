import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { entities } from "@/api/entities";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import {
  Home,
  Store,
  Receipt,
  Gift,
  User,
  X,
  Leaf,
  LogOut,
  MessageCircle,
  ShoppingCart,
  ClipboardList,
  ChevronLeft,
  Menu,
  Shield,
  Stethoscope,
  FileBadge2,
  FileSignature,
  FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";

// Root pages show logo; sub-pages show back arrow on mobile
const ROOT_PAGES = ["Home", "Dispensaries", "Chat", "Buzon", "Profile", "Transactions", "Rewards", "MyOrders", "DispensaryOrders", "AdminPanel", "AdminContracts", "DoctorDashboard", "DoctorProfile"];

// Navegación para médicos
const DOCTOR_NAV_ITEMS = [
  { name: "Mi Panel", page: "DoctorDashboard", icon: Stethoscope },
  { name: "Buzón", page: "Buzon", icon: MessageCircle },
  { name: "Mi Perfil", page: "DoctorProfile", icon: User },
];

const DOCTOR_BOTTOM_TABS = [
  { name: "Panel", page: "DoctorDashboard", icon: Stethoscope },
  { name: "Buzón", page: "Buzon", icon: MessageCircle },
  { name: "Perfil", page: "DoctorProfile", icon: User },
];

// Navegación para pacientes — sigue el flujo: Inicio → Documentos → Dispensario → Adhesión → Perfil
const NAV_ITEMS = [
  { name: "Inicio", page: "Home", icon: Home },
  { name: "Documentos", page: "PatientDocumentos", icon: FileText },
  { name: "Dispensario", page: "Dispensaries", icon: Store },
  { name: "Mi Adhesión", page: "MyAdmission", icon: ClipboardList },
  { name: "Buzón", page: "Buzon", icon: MessageCircle },
  { name: "Mi Perfil", page: "Profile", icon: User },
];

// Bottom tab bar mobile
const BOTTOM_TABS = [
  { name: "Inicio", page: "Home", icon: Home },
  { name: "Dispensario", page: "Dispensaries", icon: Store },
  { name: "Buzón", page: "Buzon", icon: MessageCircle },
  { name: "Perfil", page: "Profile", icon: User },
];

// Mesa de ayuda: nav mínima (solo buzón)
const MESA_NAV = [
  { name: "Buzón", page: "Buzon", icon: MessageCircle },
];

export default function Layout({ children, currentPageName }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isDoctor, setIsDoctor] = useState(null); // null = aún verificando
  const [isMesa, setIsMesa] = useState(false);
  const { user, logout: authLogout } = useAuth();
  const navigate = useNavigate();

  const isSubPage = !ROOT_PAGES.includes(currentPageName);

  useEffect(() => {
    if (!user?.email) return;
    entities.Doctor.filter({ user_email: user.email })
      .then(docs => setIsDoctor(docs.length > 0))
      .catch(() => setIsDoctor(false));
    if (user?.id) {
      supabase.from('support_desk').select('id').eq('id', user.id).maybeSingle()
        .then(({ data }) => setIsMesa(!!data))
        .catch(() => setIsMesa(false));
    }
  }, [user?.email, user?.id]);

  const navItems = isMesa ? MESA_NAV : isDoctor ? DOCTOR_NAV_ITEMS : NAV_ITEMS;
  const bottomTabs = isMesa ? MESA_NAV : isDoctor ? DOCTOR_BOTTOM_TABS : BOTTOM_TABS;

  const handleLogout = () => authLogout();

  // Sin shell en Onboarding, Logout, ni en Home cuando no hay sesión (landing GE ONG)
  if (currentPageName === "Onboarding" || currentPageName === "Logout" || (currentPageName === "Home" && !user)) {
    return (
      <>
        <style>{`
          :root { --primary: 152 60% 36%; --primary-foreground: 0 0% 100%; }
          * { -webkit-tap-highlight-color: transparent; }
        `}</style>
        {children}
      </>
    );
  }

  return (
    <div
      className="min-h-screen"
      style={{ paddingTop: "env(safe-area-inset-top)" }}
    >
      <style>{`
        :root { --primary: 152 60% 36%; --primary-foreground: 0 0% 100%; }
        * { -webkit-tap-highlight-color: transparent; }
        body { overscroll-behavior: none; -webkit-overflow-scrolling: touch; }
        button, nav, a { -webkit-user-select: none; user-select: none; }
        @media (prefers-color-scheme: dark) {
          body { background-color: #1c1917; color: #f5f5f4; }
        }
      `}</style>

      {/* ── Top Header ── */}
      <header className="sticky top-0 z-50 border-b border-white/[0.08]" style={{ background: "#082518" }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-4" style={{ minHeight: "64px" }}>

          {/* Left: back arrow (mobile sub-pages) OR logo */}
          <div className="flex items-center gap-2 shrink-0">
            {isSubPage && (
              <button
                onClick={() => navigate(-1)}
                className="md:hidden flex items-center gap-1 text-white/50 hover:text-white/90 shrink-0 select-none transition-colors"
                aria-label="Volver"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}
            <Link to={createPageUrl("Home")} className="flex items-center select-none shrink-0">
              <img
                src="/logo-gran-espiritu.png"
                alt="Gran Espíritu"
                className="h-14 w-auto"
                draggable={false}
              />
            </Link>
          </div>

          {/* Desktop nav — centro */}
          {isDoctor !== null && (
            <nav className="hidden md:flex flex-1 items-center gap-0.5 justify-center">
              {navItems.map(({ name, page, icon: Icon }) => {
                const isActive = currentPageName === page;
                return (
                  <Link
                    key={page}
                    to={createPageUrl(page)}
                    className={`select-none flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-150
                      ${isActive
                        ? "bg-amber-500/15 text-amber-400 border border-amber-500/20"
                        : "text-white/50 hover:text-white/90 hover:bg-white/[0.07]"}`}
                  >
                    <Icon className="w-4 h-4" />
                    {name}
                  </Link>
                );
              })}
              {!isDoctor && user?.role === "admin" && (
                <Link
                  to={createPageUrl("AdminPanel")}
                  className={`select-none flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-150
                    ${currentPageName === "AdminPanel" ? "bg-amber-500/15 text-amber-400 border border-amber-500/20" : "text-white/50 hover:text-white/90 hover:bg-white/[0.07]"}`}
                >
                  <Shield className="w-4 h-4" />
                  Admin
                </Link>
              )}
              {!isDoctor && user?.role === "admin" && (
                <Link
                  to={createPageUrl("AdminContracts")}
                  className={`select-none flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-150
                    ${currentPageName === "AdminContracts" ? "bg-amber-500/15 text-amber-400 border border-amber-500/20" : "text-white/50 hover:text-white/90 hover:bg-white/[0.07]"}`}
                >
                  <FileSignature className="w-4 h-4" />
                  Contratos
                </Link>
              )}
            </nav>
          )}

          {/* Right: user info + logout */}
          <div className="flex items-center gap-2 shrink-0">
            {user && (
              <div className="hidden md:flex items-center gap-2">
                <span className="text-sm text-white/40 max-w-[140px] truncate">{user.full_name || user.email}</span>
                <button onClick={handleLogout} className="p-2 rounded-xl text-white/35 hover:text-white/80 hover:bg-white/[0.07] transition-all select-none">
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            )}
            <button
              className="md:hidden p-2 rounded-xl text-white/50 hover:text-white/90 hover:bg-white/[0.07] transition-all select-none"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* ── Mobile slide-down menu ── */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            key="mobile-menu"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.15 }}
            className="md:hidden fixed inset-x-0 top-16 z-40 backdrop-blur-xl border-b border-white/[0.08] shadow-2xl"
            style={{ background: "#082518" }}
          >
            <nav className="flex flex-col p-3 gap-1">
              {!isDoctor && user?.role === "admin" && (
                <Link
                  to={createPageUrl("AdminPanel")}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`select-none flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all
                    ${currentPageName === "AdminPanel" ? "bg-amber-500/15 text-amber-400" : "text-white/60 hover:text-white hover:bg-white/[0.07]"}`}
                >
                  <Shield className="w-4 h-4" />
                  Admin
                </Link>
              )}
              {!isDoctor && user?.role === "admin" && (
                <Link
                  to={createPageUrl("AdminContracts")}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`select-none flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all
                    ${currentPageName === "AdminContracts" ? "bg-amber-500/15 text-amber-400" : "text-white/60 hover:text-white hover:bg-white/[0.07]"}`}
                >
                  <FileSignature className="w-4 h-4" />
                  Altas y Contratos
                </Link>
              )}
              {!isDoctor && (
                <Link
                  to={createPageUrl("MyAdmission")}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`select-none flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all
                    ${currentPageName === "MyAdmission" ? "bg-amber-500/15 text-amber-400" : "text-white/60 hover:text-white hover:bg-white/[0.07]"}`}
                >
                  <ClipboardList className="w-4 h-4" />
                  Mi Adhesión
                </Link>
              )}
              {user && (
                <>
                  <div className="border-t border-white/[0.08] mt-1 pt-1">
                    <span className="px-4 py-2 text-xs text-white/30 block">{user.full_name || user.email}</span>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="select-none flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-red-400/80 hover:text-red-400 hover:bg-red-500/10 transition-all"
                  >
                    <LogOut className="w-4 h-4" />
                    Cerrar Sesión
                  </button>
                </>
              )}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Main content ── */}
      <main
        className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8"
        style={{ paddingBottom: "calc(4.5rem + env(safe-area-inset-bottom))" }}
      >
        {children}
      </main>

      {/* ── Mobile Bottom Tab Bar ── */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-50 backdrop-blur-xl border-t border-white/[0.08] flex items-center justify-around"
        style={{
          background: "#082518",
          paddingBottom: "env(safe-area-inset-bottom)",
          paddingLeft: "env(safe-area-inset-left)",
          paddingRight: "env(safe-area-inset-right)",
        }}
      >
        {bottomTabs.map(({ name, page, icon: Icon }) => {
          const isActive = currentPageName === page;
          return (
            <Link
              key={page}
              to={createPageUrl(page)}
              className={`select-none flex flex-col items-center gap-0.5 px-4 py-2 transition-colors
                ${isActive ? "text-amber-400" : "text-white/35"}`}
            >
              <Icon className={`w-6 h-6 transition-transform duration-150 ${isActive ? "scale-110" : ""}`} />
              <span className="text-[10px] font-medium">{name}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}