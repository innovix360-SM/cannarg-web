import React, { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { Send, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { format } from "date-fns";
import { es } from "date-fns/locale";

export default function ChatWindow({ conversation, currentUser, senderType }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    if (!conversation) return;

    // Load messages
    base44.entities.Message.filter({ conversation_id: conversation.conversation_id }, "created_date")
      .then(setMessages);

    // Mark as read
    base44.entities.Message.filter({
      conversation_id: conversation.conversation_id,
      is_read: false,
    }).then((unread) => {
      unread.forEach((m) => {
        if (m.sender_id !== currentUser.email) {
          base44.entities.Message.update(m.id, { is_read: true });
        }
      });
    });

    // Subscribe to real-time updates
    const unsubscribe = base44.entities.Message.subscribe((event) => {
      if (event.data?.conversation_id !== conversation.conversation_id) return;
      if (event.type === "create") {
        setMessages((prev) => {
          if (prev.find((m) => m.id === event.id)) return prev;
          return [...prev, event.data];
        });
        if (event.data.sender_id !== currentUser.email) {
          base44.entities.Message.update(event.id, { is_read: true });
        }
      }
    });

    return () => unsubscribe();
  }, [conversation?.conversation_id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async () => {
    if (!text.trim() || sending) return;
    setSending(true);
    const msgData = {
      conversation_id: conversation.conversation_id,
      sender_id: currentUser.email,
      sender_name: currentUser.full_name || currentUser.email,
      sender_type: senderType,
      content: text.trim(),
      patient_id: conversation.patient_id,
      dispensary_id: conversation.dispensary_id,
      dispensary_name: conversation.dispensary_name,
      patient_name: conversation.patient_name,
      is_read: false,
    };
    // Optimistic update: show message immediately with a temp id
    const optimisticMsg = { ...msgData, id: `optimistic-${Date.now()}`, created_date: new Date().toISOString() };
    setMessages((prev) => [...prev, optimisticMsg]);
    setText("");
    await base44.entities.Message.create(msgData);
    setSending(false);
  };

  if (!conversation) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center p-8">
        <div className="w-16 h-16 bg-emerald-50 rounded-2xl flex items-center justify-center mb-4">
          <MessageCircle className="w-8 h-8 text-emerald-400" />
        </div>
        <p className="font-semibold text-stone-700">Seleccioná una conversación</p>
        <p className="text-sm text-stone-400 mt-1">O iniciá una nueva desde un dispensario</p>
      </div>
    );
  }

  // Group messages by date
  const grouped = messages.reduce((acc, msg) => {
    const day = msg.created_date ? format(new Date(msg.created_date), "d MMM yyyy", { locale: es }) : "Hoy";
    if (!acc[day]) acc[day] = [];
    acc[day].push(msg);
    return acc;
  }, {});

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-5 py-4 border-b border-stone-100 flex items-center gap-3 bg-white">
        <div className="w-9 h-9 bg-emerald-100 rounded-xl flex items-center justify-center font-bold text-emerald-700">
          {conversation.otherName?.[0]?.toUpperCase()}
        </div>
        <div>
          <p className="font-semibold text-stone-900 text-sm">{conversation.otherName}</p>
          <p className="text-xs text-stone-400">{senderType === "paciente" ? "Dispensario" : "Paciente"}</p>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-stone-50/50">
        {Object.entries(grouped).map(([day, msgs]) => (
          <div key={day}>
            <div className="flex items-center gap-3 my-3">
              <div className="flex-1 h-px bg-stone-200" />
              <span className="text-xs text-stone-400 px-2">{day}</span>
              <div className="flex-1 h-px bg-stone-200" />
            </div>
            <div className="space-y-2">
              {msgs.map((msg) => {
                const isMe = msg.sender_id === currentUser.email;
                return (
                  <div key={msg.id} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[75%] rounded-2xl px-4 py-2.5 ${
                      isMe
                        ? "bg-emerald-600 text-white rounded-br-sm"
                        : "bg-white text-stone-800 border border-stone-200 rounded-bl-sm shadow-sm"
                    }`}>
                      <p className="text-sm leading-relaxed">{msg.content}</p>
                      <p className={`text-xs mt-1 ${isMe ? "text-emerald-200" : "text-stone-400"}`}>
                        {msg.created_date && format(new Date(msg.created_date), "HH:mm")}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="p-4 border-t border-stone-100 bg-white flex gap-3 items-center">
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
          placeholder="Escribí un mensaje..."
          className="rounded-xl flex-1"
        />
        <Button
          onClick={handleSend}
          disabled={!text.trim() || sending}
          className="bg-emerald-600 hover:bg-emerald-700 rounded-xl h-10 w-10 p-0 shrink-0"
        >
          <Send className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}