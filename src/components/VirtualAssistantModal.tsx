/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { INSTITUTION_INFO } from '../data/iutirlaData';
import { getLocalInstitutionalResponse, ChatMessage } from '../utils/aiAssistant';
import { 
  X, 
  Send, 
  Sparkles, 
  RotateCcw, 
  Bot, 
  User, 
  ShieldCheck, 
  HelpCircle,
  Clock,
  CreditCard,
  AlertTriangle
} from 'lucide-react';

interface VirtualAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateOption?: (id: number) => void;
}

export const VirtualAssistantModal: React.FC<VirtualAssistantModalProps> = ({
  isOpen,
  onClose,
  onNavigateOption,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'msg-init',
      sender: 'assistant',
      text: `### Control de Estudio — Personal Docente (IUTIRLA)

A continuación te daré una serie de opciones con funciones correspondientes a la función de departamento de control de estudio:

1. **Horarios y horas de ingreso de la institución** (07:30 AM, salida según última materia y cronograma de Informática - Segundo Trimestre).
2. **Registro de comprobantes de pagos** (Transferencias bancarias, validación de captura máx. 6 MB y envío a iacontroldeestudioiutirlag@gmail.com).
3. **Aval** (Facturación y Aval Oficial digitalizado archivado en iacontroldeestudioiutirlag@gmail.com).
4. **Mora y materias pendientes** (Lapsos admitidos de 15 días, alerta y derivación al Departamento de Atención al Cliente).

*Ingrese el número de su opción (del 1 al 4) o escriba su consulta administrativa:*`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      category: 'menu',
    },
  ]);

  const [input, setInput] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  if (!isOpen) return null;

  const sendMessage = async (textToSend: string) => {
    const userText = textToSend.trim();
    if (!userText || isLoading) return;

    const userMessage: ChatMessage = {
      id: `msg-user-${Date.now()}`,
      sender: 'user',
      text: userText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      // Send to server API
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userText,
          history: messages.map((m) => ({ sender: m.sender, text: m.text })),
        }),
      });

      if (!response.ok) {
        throw new Error('Servidor offline');
      }

      const data = await response.json();
      const replyText = data.text || getLocalInstitutionalResponse(userText);

      setMessages((prev) => [
        ...prev,
        {
          id: `msg-asst-${Date.now()}`,
          sender: 'assistant',
          text: replyText,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } catch {
      // Seamless local rule-based response
      const localReply = getLocalInstitutionalResponse(userText);
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-asst-${Date.now()}`,
          sender: 'assistant',
          text: localReply,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setMessages([
      {
        id: `msg-init-${Date.now()}`,
        sender: 'assistant',
        text: `### Control de Estudio — Personal Docente (IUTIRLA)

A continuación te daré una serie de opciones con funciones correspondientes a la función de departamento de control de estudio:

1. **Horarios y horas de ingreso de la institución**
2. **Opciones de pago e instrucciones (IUTIRLA SAA)**
3. **Mora y pago de materias pendientes**
4. **Ayuda y recomendaciones**

*Por favor elija una opción ingresando un número del 1 al 4:*`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        category: 'menu',
      },
    ]);
  };

  const quickChips = [
    { label: '1. Horarios e Ingreso', value: '1' },
    { label: '2. Pagos SAA (6 MB)', value: '2' },
    { label: '3. Mora y Materias', value: '3' },
    { label: '4. Ayuda y Autores', value: '4' },
    { label: 'Menú Inicial', value: 'menu' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs">
      <div className="relative w-full max-w-2xl h-[90vh] max-h-[700px] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center font-bold">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-amber-400 uppercase tracking-wide">
                  IA de Control de Estudio
                </span>
                <span className="text-[10px] text-slate-400">· IUTIRLA</span>
              </div>
              <p className="text-[11px] text-slate-300">
                Desarrollada por {INSTITUTION_INFO.authors.join(' y ')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={handleReset}
              title="Reiniciar chat al menú inicial"
              className="p-1.5 text-slate-400 hover:text-white rounded-md transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-md transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Quick Chips Bar */}
        <div className="px-4 py-2 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0">
          <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider shrink-0 mr-1">
            Accesos:
          </span>
          {quickChips.map((chip) => (
            <button
              key={chip.label}
              onClick={() => sendMessage(chip.value)}
              className="px-2.5 py-1 text-xs font-medium rounded bg-white dark:bg-slate-700 hover:bg-slate-100 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-600 whitespace-nowrap shrink-0 transition-colors"
            >
              {chip.label}
            </button>
          ))}
        </div>

        {/* Messages Viewport */}
        <div ref={scrollRef} className="flex-1 p-4 overflow-y-auto space-y-4 text-xs leading-relaxed">
          {messages.map((msg) => {
            const isUser = msg.sender === 'user';
            return (
              <div
                key={msg.id}
                className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="w-7 h-7 rounded-md bg-blue-950 dark:bg-amber-500 text-white dark:text-slate-950 flex items-center justify-center shrink-0 text-xs font-bold mt-1">
                    CE
                  </div>
                )}

                <div
                  className={`max-w-[85%] rounded-xl p-3.5 space-y-2 ${
                    isUser
                      ? 'bg-blue-950 text-white rounded-br-none'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-bl-none border border-slate-200 dark:border-slate-700/80'
                  }`}
                >
                  <div className="whitespace-pre-wrap leading-relaxed">
                    {msg.text}
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-200/40 dark:border-slate-700/40">
                    <span>{isUser ? 'Usuario' : 'Control de Estudio IUTIRLA'}</span>
                    <span>{msg.timestamp}</span>
                  </div>
                </div>

                {isUser && (
                  <div className="w-7 h-7 rounded-md bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 text-xs font-bold mt-1">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            );
          })}

          {isLoading && (
            <div className="flex gap-3 justify-start">
              <div className="w-7 h-7 rounded-md bg-blue-950 dark:bg-amber-500 text-white dark:text-slate-950 flex items-center justify-center shrink-0 text-xs font-bold">
                CE
              </div>
              <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 text-xs flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-ping" />
                <span>Consultando normativa de Control de Estudio...</span>
              </div>
            </div>
          )}
        </div>

        {/* Input Bar */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Escriba 1, 2, 3 o 4, o su consulta institucional..."
              className="flex-1 text-xs px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-900/20"
            />
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              className="px-4 py-2.5 rounded-lg bg-blue-950 hover:bg-blue-900 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-slate-950 text-xs font-bold transition-colors disabled:opacity-40 flex items-center gap-1.5 shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Enviar</span>
            </button>
          </form>

          <div className="mt-2 text-center text-[10px] text-slate-400">
            Fidelidad Institucional · Respuestas estrictamente validadas por el Departamento de Control de Estudio
          </div>
        </div>
      </div>
    </div>
  );
};
