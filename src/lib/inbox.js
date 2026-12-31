import { supabase } from "@/api/supabaseClient";

// conversation_id determinista, compartido por ambas partes.
export function conversationId(a, b) {
  return [a, b].sort().join("__");
}

export async function getSupportDesk() {
  const { data } = await supabase.from("support_desk").select("id, name").limit(1).maybeSingle();
  return data; // { id, name } | null
}

// Detecta el rol del usuario logueado para el buzón: mesa_ayuda | medico | paciente.
export async function getMyInboxIdentity(user) {
  if (!user?.id) return null;

  const { data: desk } = await supabase.from("support_desk").select("id, name").eq("id", user.id).maybeSingle();
  if (desk) return { id: user.id, role: "mesa_ayuda", name: desk.name || "Mesa de ayuda" };

  const { data: doc } = await supabase.from("doctors").select("id, full_name").eq("id", user.id).maybeSingle();
  if (doc) return { id: user.id, role: "medico", name: doc.full_name ? `Dr/a. ${doc.full_name}` : (user.full_name || user.email) };

  const { data: pat } = await supabase.from("patients").select("id, full_name").eq("id", user.id).maybeSingle();
  if (pat) return { id: user.id, role: "paciente", name: pat.full_name || user.full_name || user.email };

  return null;
}
