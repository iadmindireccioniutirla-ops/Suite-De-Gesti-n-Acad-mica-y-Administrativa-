import { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { DigitalInvoiceModal } from './DigitalInvoiceModal';
import { GeminiChatView } from './GeminiChatView';
import type { PaymentSubmission } from '../data/iutirlaData';
import {
  getLocalInstitutionalResponse,
  type ChatMessage,
} from '../utils/aiAssistant';

type ActiveWidget = 'none' | 'schedule' | 'payment' | 'aval' | 'mora' | 'mail';

function createMessage(sender: ChatMessage['sender'], text: string): ChatMessage {
  return {
    id: `${sender}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    sender,
    text,
    timestamp: new Date().toLocaleTimeString('es-VE', {
      hour: '2-digit',
      minute: '2-digit',
    }),
  };
}

export function ControlStudyModule() {
  const [activeWidget, setActiveWidget] = useState<ActiveWidget>('none');
  const [invoiceSubmission, setInvoiceSubmission] = useState<PaymentSubmission | null>(
    null,
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const handleSendMessage = (text: string) => {
    setMessages((current) => [
      ...current,
      createMessage('user', text),
      createMessage('assistant', getLocalInstitutionalResponse(text)),
    ]);
  };

  return (
    <section className="space-y-6">
      <header className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-[#8B0000]/10 p-2 text-[#8B0000]">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#8B0000]">
              Departamento de Control de Estudio · IUTIRLA
            </p>
            <h2 className="mt-1 text-xl font-bold text-slate-900">
              Control de Estudio
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Consultas institucionales basadas en los datos registrados, horario,
              comprobantes, avales digitales y seguimiento de mora.
            </p>
          </div>
        </div>

      </header>

      <GeminiChatView
        messages={messages}
        isLoading={false}
        onSendMessage={handleSendMessage}
        onViewInvoice={setInvoiceSubmission}
        activeWidget={activeWidget}
        setActiveWidget={setActiveWidget}
      />

      <DigitalInvoiceModal
        submission={invoiceSubmission}
        onClose={() => setInvoiceSubmission(null)}
      />
    </section>
  );
}
