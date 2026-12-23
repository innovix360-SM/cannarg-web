import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { entities } from "@/api/entities";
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
const ROOT_PAGES = ["Home", "Dispensaries", "Chat", "Profile", "Transactions", "Rewards", "MyOrders", "DispensaryOrders", "AdminPanel", "AdminContracts", "DoctorDashboard", "DoctorProfile"];

// Navegación para médicos
const DOCTOR_NAV_ITEMS = [
  { name: "Mi Panel", page: "DoctorDashboard", icon: Stethoscope },
  { name: "Mi Perfil Médico", page: "DoctorProfile", icon: User },
  { name: "Certificados", page: "MyCertificates", icon: FileBadge2 },
  { name: "Mensajes", page: "Chat", icon: MessageCircle },
];

const DOCTOR_BOTTOM_TABS = [
  { name: "Panel", page: "DoctorDashboard", icon: Stethoscope },
  { name: "Perfil", page: "DoctorProfile", icon: User },
  { name: "Certificados", page: "MyCertificates", icon: FileBadge2 },
  { name: "Mensajes", page: "Chat", icon: MessageCircle },
];

// Bottom tab bar (mobile only)
const BOTTOM_TABS = [
  { name: "Inicio", page: "Home", icon: Home },
  { name: "Dispensarios", page: "Dispensaries", icon: Store },
  { name: "Documentos", page: "PatientDocumentos", icon: FileText },
  { name: "Perfil", page: "Profile", icon: User },
];

// Full desktop nav
const NAV_ITEMS = [
  { name: "Inicio", page: "Home", icon: Home },
  { name: "Dispensarios", page: "Dispensaries", icon: Store },
  { name: "Mensajes", page: "Chat", icon: MessageCircle },
  { name: "Mis Pedidos", page: "MyOrders", icon: ShoppingCart },
  { name: "Transacciones", page: "Transactions", icon: Receipt },
  { name: "Recompensas", page: "Rewards", icon: Gift },
  { name: "Mis Documentos", page: "PatientDocumentos", icon: FileText },
  { name: "Mi Perfil", page: "Profile", icon: User },
  { name: "Pedidos (Disp.)", page: "DispensaryOrders", icon: ClipboardList },
];

export default function Layout({ children, currentPageName }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isDoctor, setIsDoctor] = useState(false);
  const { user, logout: authLogout } = useAuth();
  const navigate = useNavigate();

  const isSubPage = !ROOT_PAGES.includes(currentPageName);

  useEffect(() => {
    if (!user?.email) return;
    entities.Doctor.filter({ user_email: user.email })
      .then(docs => setIsDoctor(docs.length > 0))
      .catch(() => {});
  }, [user?.email]);

  const navItems = isDoctor ? DOCTOR_NAV_ITEMS : NAV_ITEMS;
  const bottomTabs = isDoctor ? DOCTOR_BOTTOM_TABS : BOTTOM_TABS;

  const handleLogout = () => authLogout();

  // Sin shell en Onboarding ni en Home cuando no hay sesión (landing GE ONG)
  if (currentPageName === "Onboarding" || (currentPageName === "Home" && !user)) {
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
      className="min-h-screen bg-stone-50"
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
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-xl border-b border-stone-200/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">

          {/* Left: back arrow (mobile sub-pages) OR logo */}
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {isSubPage && (
              <button
                onClick={() => navigate(-1)}
                className="md:hidden flex items-center gap-1 text-stone-600 hover:text-stone-900 shrink-0 select-none"
                aria-label="Volver"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}
            <Link to={createPageUrl("Home")} className="flex items-center gap-2 select-none shrink-0">
              <div className="w-8 h-8 bg-gradient-to-br from-emerald-500 to-green-600 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-500/20">
                <Leaf className="w-4 h-4 text-white" />
              </div>
              <span className="text-base font-semibold tracking-tight text-stone-900 hidden sm:block">CannArgentina</span>
            </Link>
          </div>

          {/* Desktop nav — segundo renglón, debajo del logo */}
          {!isDoctor && <nav className="hidden md:flex order-last basis-full items-center gap-1 justify-center flex-wrap pt-1">
            {navItems.map(({ name, page, icon: Icon }) => {
              const isActive = currentPageName === page;
              return (
                <Link
                  key={page}
                  to={createPageUrl(page)}
                  className={`select-none flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all duration-150
                    ${isActive ? "bg-emerald-50 text-emerald-700" : "text-stone-500 hover:text-stone-900 hover:bg-stone-100"}`}
                >
                  <Icon className="w-4 h-4" />
                  {name}
                </Link>
              );
            })}
            {user?.role === "admin" && (
              <Link
                to={createPageUrl("AdminPanel")}
                className={`select-none flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all duration-150
                  ${currentPageName === "AdminPanel" ? "bg-emerald-50 text-emerald-700" : "text-stone-500 hover:text-stone-900 hover:bg-stone-100"}`}
              >
                <Shield className="w-4 h-4" />
                Admin
              </Link>
            )}
            {user?.role === "admin" && (
              <Link
                to={createPageUrl("AdminContracts")}
                className={`select-none flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all duration-150
                  ${currentPageName === "AdminContracts" ? "bg-emerald-50 text-emerald-700" : "text-stone-500 hover:text-stone-900 hover:bg-stone-100"}`}
              >
                <FileSignature className="w-4 h-4" />
                Contratos
              </Link>
            )}
          </nav>}

          {/* Right: user info + logout (desktop) / hamburger for extra items (mobile) */}
          <div className="flex items-center gap-2 shrink-0">
            {user && (
              <div className="hidden md:flex items-center gap-2">
                <span className="text-sm text-stone-500">{user.full_name || user.email}</span>
                <Button variant="ghost" size="icon" onClick={handleLogout} className="text-stone-400 select-none">
                  <LogOut className="w-4 h-4" />
                </Button>
              </div>
            )}
            {/* Mobile: extra menu for pages not in bottom tabs */}
            <button
              className="md:hidden p-2 rounded-xl hover:bg-stone-100 transition-colors select-none"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* ── Mobile slide-down menu (extra pages + logout) ── */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            key="mobile-menu"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.15 }}
            className="md:hidden fixed inset-x-0 top-14 z-40 bg-white/96 backdrop-blur-xl border-b border-stone-200 shadow-lg"
          >
            <nav className="flex flex-col p-3 gap-1">
              {(isDoctor ? [] : [
                { name: "Mis Pedidos", page: "MyOrders", icon: ShoppingCart },
                { name: "Transacciones", page: "Transactions", icon: Receipt },
                { name: "Recompensas", page: "Rewards", icon: Gift },
                { name: "Pedidos (Disp.)", page: "DispensaryOrders", icon: ClipboardList },
              ]).map(({ name, page, icon: Icon }) => (
                <Link
                  key={page}
                  to={createPageUrl(page)}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`select-none flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all
                    ${currentPageName === page ? "bg-emerald-50 text-emerald-700" : "text-stone-600 hover:bg-stone-50"}`}
                >
                  <Icon className="w-4 h-4" />
                  {name}
                </Link>
              ))}
              {user?.role === "admin" && (
                <Link
                  to={createPageUrl("AdminPanel")}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`select-none flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all
                    ${currentPageName === "AdminPanel" ? "bg-emerald-50 text-emerald-700" : "text-stone-600 hover:bg-stone-50"}`}
                >
                  <Shield className="w-4 h-4" />
                  Admin
                </Link>
              )}
              {user?.role === "admin" && (
                <Link
                  to={createPageUrl("AdminContracts")}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`select-none flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all
                    ${currentPageName === "AdminContracts" ? "bg-emerald-50 text-emerald-700" : "text-stone-600 hover:bg-stone-50"}`}
                >
                  <FileSignature className="w-4 h-4" />
                  Altas y Contratos
                </Link>
              )}
              {user && (
                <button
                  onClick={handleLogout}
                  className="select-none flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-red-500 hover:bg-red-50 mt-1"
                >
                  <LogOut className="w-4 h-4" />
                  Cerrar Sesión
                </button>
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
        className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-white/90 backdrop-blur-xl border-t border-stone-200/60 flex items-center justify-around"
        style={{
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
                ${isActive ? "text-emerald-600" : "text-stone-400"}`}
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