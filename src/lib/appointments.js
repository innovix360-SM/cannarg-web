// Turno automático: primer horario libre del médico elegido.

import { base44 } from "@/api/base44Client";

const SLOT_HOURS = [9, 10, 11, 14, 15, 16, 17];
const DAYS_AHEAD = 21;

export function toSlotValue(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatSlot(value) {
  if (!value) return "";
  return new Date(value).toLocaleString("es-AR", { dateStyle: "long", timeStyle: "short" });
}

function buildSlots() {
  const now = new Date();
  const slots = [];
  for (let i = 0; i < DAYS_AHEAD; i++) {
    const day = new Date(now);
    day.setDate(now.getDate() + i);
    const dow = day.getDay();
    if (dow === 0 || dow === 6) continue;
    for (const hour of SLOT_HOURS) {
      const slot = new Date(day);
      slot.setHours(hour, 0, 0, 0);
      if (slot <= now) continue;
      slots.push(toSlotValue(slot));
    }
  }
  return slots;
}

export async function nextAvailableSlot(doctorId) {
  const taken = await base44.entities.AdmissionRequest.filter({ doctor_id: doctorId });
  const takenSet = new Set(taken.map((r) => r.appointment_date).filter(Boolean));
  return buildSlots().find((s) => !takenSet.has(s)) || null;
}