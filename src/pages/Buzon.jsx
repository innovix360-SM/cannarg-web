import React, { useEffect, useMemo, useRef, useState } from "react";
import { auth } from "@/api/authClient";
import { supabase } from "@/api/supabaseClient";
import { entities } from "@/api/entities";
import { MessageCircle, Send, ArrowLeft, Plus, Loader2, LifeBuoy, User, Stethoscope } from "lucide-react";
import { conversationId, getMyInboxIdentity, getSupportDesk } from "@/lib/inbox";

const ROLE_ICON = { paciente: User, medico: Stethoscope, mesa_ayuda: LifeBuoy };

export default function Buzon() {
  const [me, setMe] = useState(null); // { id, role, name }
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState([]);
  const [selected, setSelected] = useState(null); // { id, role, name, conversation_id }
  const [showNew, setShowNew] = useState(false);
  const [showListMobile, setShowListMobile] = useState(true);

  useEffect(() => {
    auth.me()
      .then(async (u) => { setMe(await getMyInboxIdentity(u)); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!me?.id) return;
    const load = async () => {
      const { data } = await supabase.from("inbox_messages").select("*")
        .or(`sender_id.eq.${me.id},recipient_id.eq.${me.id}`)
        .order("created_at", { ascending: true });
      setMessages(data ?? []);
    };
    load();
    const channel = supabase.channel("inbox:" + me.id)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "inbox_messages" }, (payload) => {
        const m = payload.new;
        if (m.sender_id === me.id || m.recipient_id === me.id) {
          setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
        }
      })
      .subscribe();
    return () => supabase.removeChannel(channel);
  }, [me?.id]);

  const other = (m) =>
    m.sender_id === me.id
      ? { id: m.recipient_id, role: m.recipient_role, name: m.recipient_name }
      : { id: m.sender_id, role: m.sender_role, name: m.sender_name };

  const conversations = useMemo(() => {
    if (!me) return [];
    const map = {};
    for (const m of messages) {
      const o = other(m);
      const c = map[m.conversation_id] || { conversation_id: m.conversation_id, other: o, last: m, unread: 0 };
      c.other = o;
      if (new Date(m.created_at) >= new Date(c.last.created_at)) c.last = m;
      if (m.recipient_id === me.id && !m.is_read) c.unread += 1;
      map[m.conversation_id] = c;
    }
    return Object.values(map).sort((a, b) => new Date(b.last.created_at) - new Date(a.last.created_at));
  }, [messages, me]);

  const openConversation = async (contact) => {
    const conversation_id = conversationId(me.id, contact.id);
    setSelected({ ...contact, conversation_id });
    setShowNew(false);
    setShowListMobile(false);
    // marcar leídos
    const toRead = messages.filter((m) => m.conversation_id === conversation_id && m.recipient_id === me.id && !m.is_read);
    if (toRead.length) {
      await supabase.from("inbox_messages").update({ is_read: true }).in("id", toRead.map((m) => m.id));
      setMessages((prev) => prev.map((m) => (toRead.some((t) => t.id === m.id) ? { ...m, is_read: true } : m)));
    }
  };

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-stone-400" /></div>;
  if (!me) return (
    <div className="text-center py-16 text-stone-400">
      <MessageCircle className="w-12 h-12 mx-auto mb-2 text-stone-300" />
      <p className="text-sm">No encontramos tu perfil para el buzón.</p>
    </div>
  );

  const convMessages = selected ? messages.filter((m) => m.conversation_id === selected.conversation_id) : [];

  return (
    <div className="flex gap-4 h-[calc(100vh-180px)] min-h-[420px]">
      {/* Lista */}
      <div className={`${showListMobile ? "flex" : "hidden"} md:flex flex-col w-full md:w-80 shrink-0 bg-white rounded-2xl border border-stone-200 overflow-hidden`}>
        <div className="flex items-center justify-between p-4 border-b border-stone-100">
          <p className="font-semibold text-stone-900">Buzón</p>
          <button onClick={() => setShowNew(true)} className="flex items-center gap-1 text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg px-2.5 py-1.5">
            <Plus className="w-3.5 h-3.5" /> Nuevo
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {conversations.length === 0 && <p className="text-sm text-stone-400 text-center py-10">Sin conversaciones.</p>}
          {conversations.map((c) => {
            const Icon = ROLE_ICON[c.other.role] || User;
            return (
              <button key={c.conversation_id} onClick={() => openConversation(c.other)}
                className={`w-full flex items-center gap-3 p-3 text-left border-b border-stone-50 hover:bg-stone-50 ${selected?.conversation_id === c.conversation_id ? "bg-emerald-50/50" : ""}`}>
                <div className="w-9 h-9 rounded-full bg-stone-100 flex items-center justify-center shrink-0"><Icon className="w-4 h-4 text-stone-500" /></div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-stone-800 truncate">{c.other.name || "—"}</p>
                  <p className="text-xs text-stone-400 truncate">{c.last.content}</p>
                </div>
                {c.unread > 0 && <span className="shrink-0 bg-emerald-600 text-white text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center">{c.unread}</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* Ventana */}
      <div className={`${showListMobile ? "hidden" : "flex"} md:flex flex-1 flex-col bg-white rounded-2xl border border-stone-200 overflow-hidden`}>
        {selected ? (
          <ChatWindow me={me} other={selected} messages={convMessages} onBack={() => setShowListMobile(true)} />
        ) : (
          <div className="flex-1 flex items-center justify-center text-stone-400 text-sm">Elegí una conversación</div>
        )}
      </div>

      {showNew && <NewConversation me={me} onPick={openConversation} onClose={() => setShowNew(false)} />}
    </div>
  );
}

function ChatWindow({ me, other, messages, onBack }) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages.length]);

  const send = async () => {
    const content = text.trim();
    if (!content) return;
    setSending(true);
    try {
      const { error } = await supabase.from("inbox_messages").insert({
        conversation_id: other.conversation_id,
        sender_id: me.id, sender_role: me.role, sender_name: me.name,
        recipient_id: other.id, recipient_role: other.role, recipient_name: other.name,
        content, is_read: false,
      });
      if (error) throw error;
      setText("");
    } catch { /* noop */ }
    finally { setSending(false); }
  };

  const Icon = ROLE_ICON[other.role] || User;
  return (
    <>
      <div className="flex items-center gap-3 p-4 border-b border-stone-100">
        <button onClick={onBack} className="md:hidden text-stone-400"><ArrowLeft className="w-5 h-5" /></button>
        <div className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center"><Icon className="w-4 h-4 text-stone-500" /></div>
        <p className="font-semibold text-stone-800 truncate">{other.name || "—"}</p>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-2 bg-stone-50/40">
        {messages.length === 0 && <p className="text-center text-xs text-stone-400 py-6">Escribí el primer mensaje.</p>}
        {messages.map((m) => {
          const mine = m.sender_id === me.id;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-sm ${mine ? "bg-emerald-600 text-white" : "bg-white border border-stone-200 text-stone-700"}`}>
                {m.content}
                <span className={`block text-[10px] mt-1 ${mine ? "text-emerald-100" : "text-stone-400"}`}>
                  {new Date(m.created_at).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
      <div className="flex items-center gap-2 p-3 border-t border-stone-100">
        <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="Escribí un mensaje…" className="flex-1 h-10 px-4 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-emerald-400" />
        <button onClick={send} disabled={sending || !text.trim()} className="h-10 w-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center disabled:opacity-50">
          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </button>
      </div>
    </>
  );
}

function NewConversation({ me, onPick, onClose }) {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const list = [];
      const desk = await getSupportDesk();
      if (desk && me.role !== "mesa_ayuda") list.push({ id: desk.id, role: "mesa_ayuda", name: desk.name || "Mesa de ayuda" });

      if (me.role === "paciente" || me.role === "mesa_ayuda") {
        const docs = await entities.Doctor.filter({ is_verified: true });
        docs.forEach((d) => list.push({ id: d.id, role: "medico", name: d.full_name ? `Dr/a. ${d.full_name}` : "Médico" }));
      }
      if (me.role === "medico") {
        const { data: pats } = await supabase.from("patients").select("id, full_name").eq("doctor_id", me.id);
        (pats ?? []).forEach((p) => list.push({ id: p.id, role: "paciente", name: p.full_name || "Paciente" }));
      }
      setContacts(list.filter((c) => c.id !== me.id));
      setLoading(false);
    })();
  }, [me.id, me.role]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl w-full max-w-sm max-h-[70vh] overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="p-4 border-b border-stone-100"><p className="font-semibold text-stone-900">Nueva conversación</p></div>
        <div className="flex-1 overflow-y-auto">
          {loading && <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-stone-400" /></div>}
          {!loading && contacts.length === 0 && <p className="text-sm text-stone-400 text-center py-8">No hay contactos disponibles.</p>}
          {contacts.map((c) => {
            const Icon = ROLE_ICON[c.role] || User;
            return (
              <button key={c.id} onClick={() => onPick(c)} className="w-full flex items-center gap-3 p-3 text-left border-b border-stone-50 hover:bg-stone-50">
                <div className="w-9 h-9 rounded-full bg-stone-100 flex items-center justify-center shrink-0"><Icon className="w-4 h-4 text-stone-500" /></div>
                <span className="text-sm text-stone-800">{c.name}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
