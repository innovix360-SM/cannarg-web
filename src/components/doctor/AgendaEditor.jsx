import React, { useEffect, useState } from "react";
import { supabase } from "@/api/supabaseClient";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { Loader2, Save, CalendarDays } from "lucide-react";

const DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const SLOT_OPTIONS = [15, 20, 30, 45, 60];
const DEFAULT_DAY = { active: false, start_time: '09:00', end_time: '18:00', slot_duration_min: 30 };

export default function AgendaEditor({ doctorAuthId }) {
  const { toast } = useToast();
  const [agenda, setAgenda] = useState(DAYS.map(() => ({ ...DEFAULT_DAY })));
  const [dbIds, setDbIds] = useState(Array(7).fill(null));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!doctorAuthId) { setLoading(false); return; }
    supabase.from('doctor_schedules').select('*').eq('doctor_id', doctorAuthId).then(({ data }) => {
      if (data?.length) {
        const next = DAYS.map(() => ({ ...DEFAULT_DAY }));
        const ids = Array(7).fill(null);
        data.forEach(r => {
          next[r.day_of_week] = { active: r.active, start_time: r.start_time?.slice(0, 5) ?? '09:00', end_time: r.end_time?.slice(0, 5) ?? '18:00', slot_duration_min: r.slot_duration_min ?? 30 };
          ids[r.day_of_week] = r.id;
        });
        setAgenda(next);
        setDbIds(ids);
      }
      setLoading(false);
    });
  }, [doctorAuthId]);

  const update = (i, patch) => setAgenda(prev => prev.map((d, idx) => idx === i ? { ...d, ...patch } : d));

  const handleSave = async () => {
    setSaving(true);
    try {
      for (let i = 0; i < 7; i++) {
        const d = agenda[i];
        const payload = { doctor_id: doctorAuthId, day_of_week: i, active: d.active, start_time: d.start_time, end_time: d.end_time, slot_duration_min: d.slot_duration_min };
        if (dbIds[i]) {
          await supabase.from('doctor_schedules').update(payload).eq('id', dbIds[i]);
        } else if (d.active) {
          const { data } = await supabase.from('doctor_schedules').insert(payload).select('id').single();
          if (data?.id) setDbIds(prev => prev.map((id, idx) => idx === i ? data.id : id));
        }
      }
      toast({ title: 'Agenda guardada' });
    } catch {
      toast({ title: 'Error al guardar agenda', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin text-stone-400" /></div>;

  return (
    <div className="bg-white rounded-2xl border border-stone-100 p-5 space-y-4">
      <div className="flex items-center gap-2">
        <CalendarDays className="w-5 h-5 text-emerald-600" />
        <p className="text-sm font-semibold text-stone-700">Mi Agenda de turnos</p>
      </div>
      <div className="space-y-2">
        {DAYS.map((day, i) => (
          <div key={i} className={`rounded-xl border p-3 transition-colors ${agenda[i].active ? 'border-emerald-200 bg-emerald-50/50' : 'border-stone-100 bg-stone-50/50'}`}>
            <div className="flex items-center gap-3 flex-wrap">
              <label className="flex items-center gap-2 cursor-pointer select-none w-14">
                <input type="checkbox" className="accent-emerald-600 w-4 h-4" checked={agenda[i].active} onChange={e => update(i, { active: e.target.checked })} />
                <span className="text-sm font-medium text-stone-700">{day}</span>
              </label>
              {agenda[i].active && (
                <>
                  <div className="flex items-center gap-1.5 text-xs text-stone-500">
                    <span>De</span>
                    <input type="time" value={agenda[i].start_time} onChange={e => update(i, { start_time: e.target.value })} className="border border-stone-200 rounded-lg px-2 py-1 text-xs text-stone-700 bg-white" />
                    <span>a</span>
                    <input type="time" value={agenda[i].end_time} onChange={e => update(i, { end_time: e.target.value })} className="border border-stone-200 rounded-lg px-2 py-1 text-xs text-stone-700 bg-white" />
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-stone-500">
                    <span>Turno</span>
                    <select value={agenda[i].slot_duration_min} onChange={e => update(i, { slot_duration_min: Number(e.target.value) })} className="border border-stone-200 rounded-lg px-2 py-1 text-xs text-stone-700 bg-white">
                      {SLOT_OPTIONS.map(o => <option key={o} value={o}>{o} min</option>)}
                    </select>
                  </div>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
      <Button onClick={handleSave} disabled={saving} size="sm" className="bg-emerald-600 hover:bg-emerald-700 gap-1.5">
        {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
        Guardar agenda
      </Button>
    </div>
  );
}
