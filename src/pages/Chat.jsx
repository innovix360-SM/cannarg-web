import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { entities } from "@/api/entities";
import { useAuth } from "@/lib/AuthContext";
import { MessageCircle, ArrowLeft } from "lucide-react";
import ConversationList from "../components/chat/ConversationList";
import ChatWindow from "../components/chat/ChatWindow";

export default function Chat() {
  const [user, setUser] = useState(null);
  const [patient, setPatient] = useState(null);
  const [dispensary, setDispensary] = useState(null);
  const [senderType, setSenderType] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [selected, setSelected] = useState(null);
  const [showList, setShowList] = useState(true); // mobile toggle

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const startWithDispensaryId = urlParams.get("dispensary_id");
    const startWithDispensaryName = urlParams.get("dispensary_name");

    base44.auth.me().then(async (u) => {
      setUser(u);

      const [patients, dispensaries] = await Promise.all([
        entities.Patient.filter({ email: u.email }),
        entities.Dispensary.filter({ email: u.email }),
      ]);

      let currentPatient = null;
      let currentDispensary = null;

      if (patients.length > 0) {
        currentPatient = patients[0];
        setPatient(currentPatient);
        setSenderType("paciente");
      } else if (dispensaries.length > 0) {
        currentDispensary = dispensaries[0];
        setDispensary(currentDispensary);
        setSenderType("dispensario");
      }

      // Load conversations
      await loadConversations(u, currentPatient, currentDispensary, startWithDispensaryId, startWithDispensaryName);
    }).catch(() => {});
  }, []);

  const loadConversations = async (u, pat, disp, startDispId, startDispName) => {
    let allMessages = [];

    if (pat) {
      allMessages = await entities.Message.filter({ patient_id: pat.id }, "-created_date");
    } else if (disp) {
      allMessages = await entities.Message.filter({ dispensary_id: disp.id }, "-created_date");
    }

    // Group by conversation_id
    const convMap = {};
    allMessages.forEach((msg) => {
      if (!convMap[msg.conversation_id]) {
        convMap[msg.conversation_id] = {
          conversation_id: msg.conversation_id,
          patient_id: msg.patient_id,
          dispensary_id: msg.dispensary_id,
          dispensary_name: msg.dispensary_name,
          patient_name: msg.patient_name,
          otherName: pat ? msg.dispensary_name : msg.patient_name,
          lastMessage: msg,
        };
      }
    });

    const convList = Object.values(convMap);

    // If starting a new conversation from dispensary detail
    if (startDispId && pat) {
      const convId = `${pat.id}_${startDispId}`;
      if (!convMap[convId]) {
        const newConv = {
          conversation_id: convId,
          patient_id: pat.id,
          dispensary_id: startDispId,
          dispensary_name: decodeURIComponent(startDispName || ""),
          patient_name: pat.full_name,
          otherName: decodeURIComponent(startDispName || ""),
          lastMessage: null,
        };
        convList.unshift(newConv);
        setSelected(newConv);
        setShowList(false);
      } else {
        setSelected(convMap[convId]);
        setShowList(false);
      }
    }

    setConversations(convList);
  };

  const handleSelect = (conv) => {
    setSelected(conv);
    setShowList(false);
  };

  if (!user) {
    return <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" /></div>;
  }

  return (
    <div className="h-[calc(100vh-8rem)]">
      <div className="bg-white rounded-2xl border border-stone-200/60 shadow-sm overflow-hidden h-full flex">

        {/* Sidebar - conversation list */}
        <div className={`w-full md:w-80 md:flex flex-col border-r border-stone-100 shrink-0 ${showList ? "flex" : "hidden"} md:flex`}>
          <div className="px-4 py-4 border-b border-stone-100">
            <div className="flex items-center gap-2">
              <MessageCircle className="w-5 h-5 text-emerald-600" />
              <h1 className="font-bold text-stone-900">Mensajes</h1>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            <ConversationList
              conversations={conversations}
              selectedId={selected?.conversation_id}
              onSelect={handleSelect}
              currentUserEmail={user?.email}
            />
          </div>
        </div>

        {/* Chat area */}
        <div className={`flex-1 flex flex-col ${!showList ? "flex" : "hidden"} md:flex`}>
          {/* Mobile back button */}
          <div className="md:hidden px-4 py-2 border-b border-stone-100">
            <button
              onClick={() => setShowList(true)}
              className="flex items-center gap-1.5 text-sm text-stone-500 hover:text-stone-800"
            >
              <ArrowLeft className="w-4 h-4" /> Conversaciones
            </button>
          </div>
          <ChatWindow
            conversation={selected}
            currentUser={user}
            senderType={senderType}
          />
        </div>
      </div>
    </div>
  );
}