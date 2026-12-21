import React from "react";
import { MessageCircle } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";

export default function ConversationList({ conversations, selectedId, onSelect, currentUserEmail }) {
  if (conversations.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-48 text-center p-4">
        <MessageCircle className="w-10 h-10 text-stone-300 mb-2" />
        <p className="text-sm text-stone-400 font-medium">No tenés conversaciones</p>
        <p className="text-xs text-stone-400 mt-1">Iniciá una desde el perfil de un dispensario</p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-stone-100">
      {conversations.map((conv) => {
        const isSelected = conv.conversation_id === selectedId;
        const isUnread = conv.lastMessage && !conv.lastMessage.is_read && conv.lastMessage.sender_id !== currentUserEmail;

        return (
          <button
            key={conv.conversation_id}
            onClick={() => onSelect(conv)}
            className={`w-full text-left px-4 py-4 hover:bg-stone-50 transition-colors ${isSelected ? "bg-emerald-50" : ""}`}
          >
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 font-bold text-lg
                ${isSelected ? "bg-emerald-100 text-emerald-700" : "bg-stone-100 text-stone-500"}`}>
                {conv.otherName?.[0]?.toUpperCase() || "?"}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className={`text-sm font-semibold truncate ${isUnread ? "text-stone-900" : "text-stone-700"}`}>
                    {conv.otherName}
                  </p>
                  {conv.lastMessage?.created_date && (
                    <span className="text-xs text-stone-400 shrink-0">
                      {format(new Date(conv.lastMessage.created_date), "HH:mm", { locale: es })}
                    </span>
                  )}
                </div>
                <p className={`text-xs truncate mt-0.5 ${isUnread ? "text-stone-700 font-medium" : "text-stone-400"}`}>
                  {conv.lastMessage?.content || "Sin mensajes"}
                </p>
              </div>
              {isUnread && (
                <div className="w-2 h-2 bg-emerald-500 rounded-full shrink-0" />
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}