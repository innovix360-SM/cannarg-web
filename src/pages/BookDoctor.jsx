import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { supabase } from "@/api/supabaseClient";
import { auth } from "@/api/authClient";
import { Button } from "@/components/ui/button";
import { Stethoscope, MapPin, Clock, ChevronLeft, Loader2, CalendarDays, Check, Phone, Mail } from "lucide-react";

const DAYS_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MONTHS_ES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function toMin(t) { const [h, m] = t.split(':').map(Number); return h * 60 + m; }
function toStr(m) { return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }

function computeSlots(start_time, end_time, slot_min) {
  const slots = [];
  let t = toMin(start_time.slice(0, 5));
  const end = toMin(end_time.slice(0, 5));
  while (t + slot_min <= end) { slots.push(toStr(t)); t += slot_min; }
  return slots;
}

function getNext14Days() {
  const days = [];
  const today = new Date();
  for (let i = 1; i <= 14; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    days.push(d);
  }
  return days;
}

export default function BookDoctor() {
  const navigate = useNavigate();
  const [authUser, setAuthUser] = useState(null);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [schedules, setSchedules] = useState([]);
  const [loadingSchedules, setLoadingSchedules] = useState(false);
  const [pickedDate, setPickedDate] = useState(null);
  const [slots, setSlots] = useState([]);
  const [bookedSlots, setBookedSlots] = useState([]);
  const [pickedSlot, setPickedSlot] = useState(null);
  const [booking, setBooking] = useState(false);
  const [booked, setBooked] = useState(false);

  const days14 = getNext14Days();

  useEffect(() => {
    auth.me().then(u => setAuthUser(u)).catch(() => {});
    supabase.from('doctors').select('id,full_name,specialty,province,city,bio,photo_url,consultation_price,phone,email')
      .eq('is_verified', true)
      .then(({ data }) => { setDoctors(data ?? []); setLoading(false); });
  }, []);

  const pickDoctor = async (doc) => {
    setSelected(doc);
    setPickedDate(null);
    setSlots([]);
    setPickedSlot(null);
    setLoadingSchedules(true);
    const { data } = await supabase.from('doctor_schedules').select('*').eq('doctor_id', doc.id).eq('active', true);
    setSchedules(data ?? []);
    setLoadingSchedules(false);
  };

  const pickDate = async (date) => {
    setPickedDate(date);
    setPickedSlot(null);
    const dow = date.getDay();
    const sched = schedules.find(s => s.day_of_week === dow);
    if (!sched) { setSlots([]); return; }
    const all = computeSlots(sched.start_time, sched.end_time, sched.slot_duration_min);
    // Fetch booked slots via RPC
    const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const { data: booked } = await supabase.rpc('get_booked_slots', { p_doctor_id: selected.id, p_date: dateStr });
    const bookedTimes = new Set((booked ?? []).map(ts => {
      const d = new Date(ts);
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }));
    setBookedSlots(bookedTimes);
    setSlots(all);
  };

  const handleBook = async () => {
    if (!authUser || !selected || !pickedDate || !pickedSlot) return;
    setBooking(true);
    try {
      const [h, m] = pickedSlot.split(':').map(Number);
      const scheduledAt = new Date(pickedDate);
      scheduledAt.setHours(h, m, 0, 0);
      const dow = pickedDate.getDay();
      const sched = schedules.find(s => s.day_of_week === dow);
      await supabase.from('appointments').insert({
        patient_id: authUser.id,
        doctor_id: selected.id,
        scheduled_at: scheduledAt.toISOString(),
        status: 'pending',
        payment_status: 'pending',
        duration_min: sched?.slot_duration_min ?? 30,
      });
      setBooked(true);
    } catch {
      alert('No se pudo reservar el turno. El horario puede estar ocupado. Intentá otro.');
    } finally {
      setBooking(false);
    }
  };

  if (booked) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="w-full max-w-sm space-y-6">
          <div className="text-center space-y-3">
            <div className="inline-flex items-center justify-center w-20 h-20 bg-emerald-500 rounded-full shadow-xl shadow-emerald-500/30">
              <Check className="w-10 h-10 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-white">¡Turno reservado!</h1>
            <p className="text-white/60 text-sm">
              Tu consulta con{" "}
              <span className="text-white font-medium">{selected?.full_name}</span>{" "}
              fue agendada. Guardá los datos de contacto del médico.
            </p>
          </div>

          {/* Contact card */}
          <div className="bg-white/[0.07] border border-white/10 rounded-2xl p-5 space-y-3">
            <p className="text-xs font-semibold text-white/40 uppercase tracking-widest">Datos de contacto — Médico</p>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 flex items-center justify-center shrink-0">
                <Stethoscope className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <p className="font-semibold text-white">{selected?.full_name}</p>
                <p className="text-xs text-white/40">{selected?.specialty}</p>
              </div>
            </div>
            {selected?.phone && (
              <a href={`tel:${selected.phone}`}
                className="flex items-center gap-3 w-full bg-white/[0.05] hover:bg-white/[0.10] rounded-xl px-4 py-3 transition-colors group">
                <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-white font-medium text-sm">{selected.phone}</span>
                <span className="ml-auto text-xs text-white/30 group-hover:text-white/60">Llamar</span>
              </a>
            )}
            {selected?.email && (
              <a href={`mailto:${selected.email}`}
                className="flex items-center gap-3 w-full bg-white/[0.05] hover:bg-white/[0.10] rounded-xl px-4 py-3 transition-colors group">
                <Mail className="w-4 h-4 text-blue-400 shrink-0" />
                <span className="text-white/80 text-sm truncate">{selected.email}</span>
                <span className="ml-auto text-xs text-white/30 group-hover:text-white/60">Mail</span>
              </a>
            )}
            {!selected?.phone && !selected?.email && (
              <p className="text-sm text-white/40 text-center py-2">El médico aún no cargó datos de contacto.</p>
            )}
          </div>

          <Button className="w-full h-12" onClick={() => navigate(createPageUrl("Home"))}>
            Ir a mi panel
          </Button>
        </div>
      </div>
    );
  }

  if (loading) {
    return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-white/60" /></div>;
  }

  // ── Doctor list ──
  if (!selected) {
    return (
      <div className="max-w-2xl mx-auto space-y-6 py-6 px-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Elegí tu médico</h1>
          <p className="text-white/60 text-sm mt-1">Seleccioná un médico para reservar tu turno de consulta</p>
        </div>
        {doctors.length === 0 && (
          <div className="bg-white/10 rounded-2xl p-8 text-center">
            <p className="text-white/60">No hay médicos disponibles por el momento.</p>
            <Button variant="ghost" className="mt-4 text-white/60" onClick={() => navigate(createPageUrl("Home"))}>Ir al inicio</Button>
          </div>
        )}
        <div className="space-y-3">
          {doctors.map(doc => (
            <button key={doc.id} onClick={() => pickDoctor(doc)}
              className="w-full text-left bg-white rounded-2xl border border-stone-200/60 p-5 hover:border-emerald-400 hover:shadow-md transition-all duration-200 group">
              <div className="flex items-start gap-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-50 flex items-center justify-center shrink-0 overflow-hidden">
                  {doc.photo_url
                    ? <img src={doc.photo_url} alt={doc.full_name} className="w-full h-full object-cover" />
                    : <Stethoscope className="w-7 h-7 text-emerald-600" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-stone-900">{doc.full_name}</p>
                  {doc.specialty && <p className="text-sm text-emerald-700 mt-0.5">{doc.specialty}</p>}
                  {(doc.province || doc.city) && (
                    <p className="text-xs text-stone-400 flex items-center gap-1 mt-1">
                      <MapPin className="w-3 h-3" />{[doc.city, doc.province].filter(Boolean).join(', ')}
                    </p>
                  )}
                  {doc.consultation_price > 0 && (
                    <p className="text-xs text-stone-500 mt-1">Consulta: ${doc.consultation_price.toLocaleString('es-AR')} ARS</p>
                  )}
                  {doc.bio && <p className="text-xs text-stone-400 mt-2 line-clamp-2">{doc.bio}</p>}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // ── Doctor selected: pick date ──
  const activeDows = new Set(schedules.map(s => s.day_of_week));

  return (
    <div className="max-w-2xl mx-auto space-y-6 py-6 px-4">
      <button onClick={() => { setSelected(null); setPickedDate(null); setSlots([]); }}
        className="text-sm text-white/50 hover:text-white flex items-center gap-1">
        <ChevronLeft className="w-4 h-4" /> Volver a médicos
      </button>

      {/* Doctor card */}
      <div className="bg-white rounded-2xl border border-stone-200/60 p-5 flex items-center gap-4">
        <div className="w-14 h-14 rounded-2xl bg-emerald-50 flex items-center justify-center shrink-0 overflow-hidden">
          {selected.photo_url
            ? <img src={selected.photo_url} alt={selected.full_name} className="w-full h-full object-cover" />
            : <Stethoscope className="w-7 h-7 text-emerald-600" />}
        </div>
        <div>
          <p className="font-semibold text-stone-900">{selected.full_name}</p>
          {selected.specialty && <p className="text-sm text-emerald-700">{selected.specialty}</p>}
        </div>
      </div>

      {loadingSchedules && <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin text-white/60" /></div>}

      {!loadingSchedules && schedules.length === 0 && (
        <div className="bg-white/10 rounded-2xl p-6 text-center">
          <CalendarDays className="w-10 h-10 text-white/30 mx-auto mb-3" />
          <p className="text-white/60 text-sm">Este médico aún no configuró su agenda. Probá con otro.</p>
        </div>
      )}

      {/* Date picker */}
      {!loadingSchedules && schedules.length > 0 && (
        <>
          <div>
            <p className="text-sm font-semibold text-white mb-3">Elegí un día disponible</p>
            <div className="grid grid-cols-7 gap-1.5">
              {days14.map((date, i) => {
                const dow = date.getDay();
                const avail = activeDows.has(dow);
                const isSelected = pickedDate?.toDateString() === date.toDateString();
                return (
                  <button key={i} disabled={!avail} onClick={() => pickDate(date)}
                    className={`rounded-xl p-2 text-center transition-all ${
                      !avail ? 'opacity-25 cursor-default bg-white/5 text-white/30'
                      : isSelected ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/30'
                      : 'bg-white text-stone-700 hover:border-emerald-400 hover:shadow-sm border border-stone-200'
                    }`}>
                    <p className="text-[10px] font-medium">{DAYS_ES[dow]}</p>
                    <p className="text-sm font-bold leading-tight">{date.getDate()}</p>
                    <p className="text-[10px]">{MONTHS_ES[date.getMonth()]}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Slot picker */}
          {pickedDate && (
            <div>
              <p className="text-sm font-semibold text-white mb-3">
                Horarios disponibles — {DAYS_ES[pickedDate.getDay()]} {pickedDate.getDate()} {MONTHS_ES[pickedDate.getMonth()]}
              </p>
              {slots.length === 0
                ? <p className="text-white/50 text-sm text-center py-4">No hay horarios para este día.</p>
                : (
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                    {slots.map(slot => {
                      const taken = bookedSlots.has(slot);
                      const isChosen = pickedSlot === slot;
                      return (
                        <button key={slot} disabled={taken} onClick={() => setPickedSlot(slot)}
                          className={`py-2.5 rounded-xl text-sm font-medium transition-all border ${
                            taken ? 'opacity-30 cursor-default bg-stone-100 border-stone-200 text-stone-400'
                            : isChosen ? 'bg-emerald-500 text-white border-emerald-500 shadow-md'
                            : 'bg-white text-stone-700 border-stone-200 hover:border-emerald-400'
                          }`}>
                          {slot}
                        </button>
                      );
                    })}
                  </div>
                )
              }
            </div>
          )}

          {pickedSlot && (
            <div className="bg-white rounded-2xl border border-emerald-200 p-5 space-y-4">
              <div className="flex items-center gap-3">
                <Clock className="w-5 h-5 text-emerald-600" />
                <div>
                  <p className="font-semibold text-stone-900">Confirmar turno</p>
                  <p className="text-sm text-stone-500">
                    {DAYS_ES[pickedDate.getDay()]} {pickedDate.getDate()} de {MONTHS_ES[pickedDate.getMonth()]} · {pickedSlot} hs
                  </p>
                  <p className="text-sm text-stone-500">con {selected.full_name}</p>
                </div>
              </div>
              <Button onClick={handleBook} disabled={booking} className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 gap-2">
                {booking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                Reservar este turno
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
