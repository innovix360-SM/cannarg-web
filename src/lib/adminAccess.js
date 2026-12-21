// Acceso al panel de administración mediante contraseña.
// La sesión desbloqueada dura lo que dura la pestaña (sessionStorage).

const STORAGE_KEY = "cannarg_admin_unlocked";
const ADMIN_PASSWORD = "Sebacapo1234";

export function isAdminUnlocked() {
  try {
    return sessionStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function unlockAdmin(password) {
  if (password !== ADMIN_PASSWORD) return false;
  try {
    sessionStorage.setItem(STORAGE_KEY, "1");
  } catch {
    // sin sessionStorage igual permitimos el acceso en esta sesión
  }
  return true;
}

export function lockAdmin() {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignorar
  }
}