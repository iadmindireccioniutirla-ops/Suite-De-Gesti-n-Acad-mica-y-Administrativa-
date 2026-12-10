/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { INSTITUTION_INFO, PaymentSubmission } from '../data/iutirlaData';
import { ChatMessage, detectSuggestedActions } from '../utils/aiAssistant';
import { InteractiveScheduleWidget } from './InteractiveScheduleWidget';
import { InteractivePaymentWidget } from './InteractivePaymentWidget';
import { InteractiveAvalWidget } from './InteractiveAvalWidget';
import { InteractiveMoraWidget } from './InteractiveMoraWidget';
import { InteractiveMailWidget } from './InteractiveMailWidget';
import { 
  Send, 
  Sparkles, 
  User, 
  ShieldCheck, 
  Copy, 
  Check, 
  Clock, 
  CreditCard, 
  FileCheck,
  AlertTriangle, 
  Mail, 
  HelpCircle, 
  ChevronRight
} from 'lucide-react';

interface GeminiChatViewProps {
  messages: ChatMessage[];
  isLoading: boolean;
  onSendMessage: (text: string) => void;
  onViewInvoice: (submission: PaymentSubmission) => void;
  activeWidget: 'none' | 'schedule' | 'payment' | 'aval' | 'mora' | 'mail';
  setActiveWidget: (widget: 'none' | 'schedule' | 'payment' | 'aval' | 'mora' | 'mail') => void;
}

export const GeminiChatView: React.FC<GeminiChatViewProps> = ({
  messages,
  isLoading,
  onSendMessage,
  onViewInvoice,
  activeWidget,
  setActiveWidget,
}) => {
  const [inputText, setInputText] = useState<string>('');
  const [copiedIndex, setCopiedIndex] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll when messages change or loading state toggles
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading, activeWidget]);

  // Auto-grow textarea
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputText(e.target.value);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 180)}px`;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSend = () => {
    const trimmed = inputText.trim();
    if (!trimmed || isLoading) return;
    onSendMessage(trimmed);
    setInputText('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(id);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  // Render text with rich formatting (tables, bold, lists, copyable blocks)
  const renderFormattedContent = (content: string, msgId: string) => {
    const parts = content.split(/(```[\s\S]*?```)/g);

    return parts.map((part, idx) => {
      // Code block
      if (part.startsWith('```') && part.endsWith('```')) {
        const rawCode = part.replace(/^```[a-z]*\n?/, '').replace(/\n?```$/, '');
        const blockId = `${msgId}-code-${idx}`;
        const isCopied = copiedIndex === blockId;

        return (
          <div key={idx} className="my-3 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 font-mono text-xs">
            <div className="flex items-center justify-between px-3 py-1.5 bg-white border-b border-slate-200 text-slate-500">
              <span className="text-[10px] uppercase font-semibold">Texto Institucional Copiable</span>
              <button
                onClick={() => copyToClipboard(rawCode, blockId)}
                className="flex items-center gap-1 text-[11px] hover:text-white transition-colors"
              >
                {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{isCopied ? '¡Copiado!' : 'Copiar'}</span>
              </button>
            </div>
            <pre className="p-3 text-slate-700 overflow-x-auto whitespace-pre-wrap leading-relaxed">
              {rawCode}
            </pre>
          </div>
        );
      }

      // Handle Markdown tables
      if (part.includes('|') && part.includes('\n|')) {
        const lines = part.trim().split('\n');
        const tableLines = lines.filter((l) => l.trim().startsWith('|'));
        const nonTableBefore = lines.slice(0, lines.indexOf(tableLines[0])).join('\n');
        const nonTableAfter = lines.slice(lines.indexOf(tableLines[tableLines.length - 1]) + 1).join('\n');

        if (tableLines.length >= 2) {
          const headerCells = tableLines[0].split('|').map((c) => c.trim()).filter(Boolean);
          const dataRows = tableLines.slice(2).map((row) =>
            row.split('|').map((c) => c.trim()).filter(Boolean)
          );

          return (
            <div key={idx} className="my-2 space-y-2">
              {nonTableBefore && <div className="whitespace-pre-wrap">{renderSimpleMarkdown(nonTableBefore)}</div>}
              <div className="overflow-x-auto rounded-xl border-2 border-[#720000] bg-white my-2 shadow-xs">
                <table className="w-full text-xs text-left border-collapse border border-[#720000] bg-white">
                  <thead>
                    <tr className="bg-white text-[#720000] border-b-2 border-[#720000]">
                      {headerCells.map((hc, hIdx) => (
                        <th key={hIdx} className="p-2.5 font-bold uppercase text-[11px] text-[#720000] border-r border-[#720000] last:border-r-0">
                          {hc}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#720000] bg-white">
                    {dataRows.map((r, rIdx) => (
                      <tr key={rIdx} className="border-b border-[#720000] hover:bg-red-50/40 transition-colors">
                        {r.map((cell, cIdx) => (
                          <td key={cIdx} className="p-2.5 text-slate-800 font-medium border-r border-[#720000] last:border-r-0">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {nonTableAfter && <div className="whitespace-pre-wrap">{renderSimpleMarkdown(nonTableAfter)}</div>}
            </div>
          );
        }
      }

      // Standard text with bold / bullet points / headers
      return (
        <div key={idx} className="whitespace-pre-wrap leading-relaxed text-sm">
          {renderSimpleMarkdown(part)}
        </div>
      );
    });
  };

  const renderSimpleMarkdown = (text: string) => {
    const lines = text.split('\n');
    return lines.map((line, lIdx) => {
      // Headers
      if (line.startsWith('### ')) {
        return (
          <h4 key={lIdx} className="text-base font-bold text-[#8B0000]  mt-2 mb-1">
            {line.replace('### ', '')}
          </h4>
        );
      }
      if (line.startsWith('#### ')) {
        return (
          <h5 key={lIdx} className="text-sm font-semibold text-slate-800  mt-2 mb-1">
            {line.replace('#### ', '')}
          </h5>
        );
      }
      // Divider
      if (line.trim() === '---') {
        return <hr key={lIdx} className="my-2.5 border-slate-200 " />;
      }
      // Bullet items
      if (line.trim().startsWith('* ') || line.trim().startsWith('- ')) {
        const itemContent = line.trim().replace(/^[\*\-]\s+/, '');
        return (
          <div key={lIdx} className="flex items-start gap-2 my-0.5 ml-2">
            <span className="text-[#8B0000] font-bold shrink-0 leading-tight">•</span>
            <span>{parseInlineBold(itemContent)}</span>
          </div>
        );
      }
      // Numbered list
      if (/^\d+\.\s/.test(line.trim())) {
        return (
          <div key={lIdx} className="my-1 font-medium text-slate-800 ">
            {parseInlineBold(line)}
          </div>
        );
      }

      return (
        <p key={lIdx} className="my-1">
          {parseInlineBold(line)}
        </p>
      );
    });
  };

  const parseInlineBold = (str: string) => {
    const parts = str.split(/(\*\*.*?\*\*)/g);
    return parts.map((seg, sIdx) => {
      if (seg.startsWith('**') && seg.endsWith('**')) {
        return (
          <strong key={sIdx} className="font-semibold text-[#8B0000] ">
            {seg.slice(2, -2)}
          </strong>
        );
      }
      return seg;
    });
  };

  const isThreadEmpty = messages.length <= 1;

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-white  text-slate-900  transition-colors relative">
      {/* Scrollable messages container (Clean White Central Area) */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 scrollbar-thin scrollbar-thumb-slate-300  bg-white ">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Welcome Screen when chat is fresh */}
          {isThreadEmpty && (
            <div className="py-6 sm:py-10 space-y-8 animate-fade-in text-center sm:text-left">
              {/* Hero Greeting */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#8B0000]/15 border border-[#8B0000]/30 p-1 flex items-center justify-center shrink-0 shadow-md overflow-hidden">
                    <img 
                      src="/assets/aistudio/logo_3e09a471.png"
                      alt="Escudo Oficial IUTIRLA" 
                      className="w-full h-full object-contain"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = '/logo.png';
                      }}
                    />
                  </div>
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#720000]/10 text-[#720000]  border border-[#720000]/20 text-xs font-semibold">
                    <Sparkles className="w-3.5 h-3.5 text-[#720000] " />
                    <span>Control de Estudio IUTIRLA · Personal Docente</span>
                  </div>
                </div>

                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900  leading-tight">
                  ¿En qué podemos asistirle hoy?
                </h1>

                <p className="text-sm text-slate-600  max-w-2xl leading-relaxed">
                  Sistema de gestión y consultas para el personal docente y autorizado del IUTIRLA. Desarrollado por los alumnos{' '}
                  <strong className="text-slate-900  font-semibold">{INSTITUTION_INFO.authors.join(' y ')}</strong>{' '}
                  con respuestas basadas en los datos disponibles y el principio de cero alucinaciones.
                </p>
              </div>

              {/* Action Cards Grid (1. Horarios, 2. Registro de pagos, 3. Aval, 4. Mora, Redactor, Ayuda) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
                <button
                  onClick={() => onSendMessage('1')}
                  className="p-4 rounded-2xl bg-slate-50  border border-slate-200  hover:border-[#8B0000]/60  text-left transition-all hover:shadow-md group space-y-2"
                >
                  <div className="w-8 h-8 rounded-lg bg-[#8B0000]/15 text-[#8B0000]  flex items-center justify-center">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-xs text-slate-900  block group-hover:text-[#8B0000]  transition-colors">
                      1. Horarios e Ingreso Oficial
                    </span>
                    <span className="text-[11px] text-slate-500  line-clamp-2 mt-0.5">
                      Ingreso 07:30 AM, horas de salida y cronograma de Informática (Trimestre II).
                    </span>
                  </div>
                  <span className="text-[10px] text-[#8B0000]  font-semibold flex items-center gap-1 pt-1">
                    Consultar horarios <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </button>

                <button
                  onClick={() => onSendMessage('2')}
                  className="p-4 rounded-2xl bg-slate-50  border border-slate-200  hover:border-emerald-500/60  text-left transition-all hover:shadow-md group space-y-2"
                >
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-600  flex items-center justify-center">
                    <CreditCard className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-xs text-slate-900  block group-hover:text-emerald-600  transition-colors">
                      2. Registro de Comprobantes de Pagos
                    </span>
                    <span className="text-[11px] text-slate-500  line-clamp-2 mt-0.5">
                      Guarda comprobantes localmente (máx. 6 MB); la remisión institucional es manual.
                    </span>
                  </div>
                  <span className="text-[10px] text-emerald-600  font-semibold flex items-center gap-1 pt-1">
                    Registrar comprobante <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </button>

                <button
                  onClick={() => onSendMessage('3')}
                  className="p-4 rounded-2xl bg-slate-50  border border-slate-200  hover:border-[#8B0000]/60  text-left transition-all hover:shadow-md group space-y-2"
                >
                  <div className="w-8 h-8 rounded-lg bg-[#8B0000]/15 text-[#8B0000]  flex items-center justify-center">
                    <FileCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-xs text-slate-900  block group-hover:text-[#8B0000]  transition-colors">
                      3. Aval Oficial y Facturación
                    </span>
                    <span className="text-[11px] text-slate-500  line-clamp-2 mt-0.5">
                      Registra solicitudes y prepara copias imprimibles; la emisión oficial requiere validación institucional.
                    </span>
                  </div>
                  <span className="text-[10px] text-[#8B0000]  font-semibold flex items-center gap-1 pt-1">
                    Ver avales oficiales <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </button>

                <button
                  onClick={() => onSendMessage('4')}
                  className="p-4 rounded-2xl bg-slate-50  border border-slate-200  hover:border-rose-500/60  text-left transition-all hover:shadow-md group space-y-2"
                >
                  <div className="w-8 h-8 rounded-lg bg-rose-500/15 text-rose-600  flex items-center justify-center">
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-xs text-slate-900  block group-hover:text-rose-600  transition-colors">
                      4. Mora y Materias Pendientes
                    </span>
                    <span className="text-[11px] text-slate-500  line-clamp-2 mt-0.5">
                      Lapso reglamentario de 15 días y advertencia obligatoria de Atención al Cliente si expiró.
                    </span>
                  </div>
                  <span className="text-[10px] text-rose-600  font-semibold flex items-center gap-1 pt-1">
                    Verificar plazos <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </button>

                <button
                  onClick={() => onSendMessage('Redactar un correo institucional')}
                  className="p-4 rounded-2xl bg-slate-50  border border-slate-200  hover:border-cyan-500/60  text-left transition-all hover:shadow-md group space-y-2"
                >
                  <div className="w-8 h-8 rounded-lg bg-cyan-500/15 text-cyan-600  flex items-center justify-center">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-xs text-slate-900  block group-hover:text-cyan-600  transition-colors">
                      Redactor de Correo Oficial
                    </span>
                    <span className="text-[11px] text-slate-500  line-clamp-2 mt-0.5">
                      Generar cartas y comunicaciones formales para Coordinación o Decanato.
                    </span>
                  </div>
                  <span className="text-[10px] text-cyan-600  font-semibold flex items-center gap-1 pt-1">
                    Redactar oficio <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </button>

                <button
                  onClick={() => onSendMessage('Ayuda y desarrolladores')}
                  className="p-4 rounded-2xl bg-slate-50  border border-slate-200  hover:border-[#8B0000]/60  text-left transition-all hover:shadow-md group space-y-2"
                >
                  <div className="w-8 h-8 rounded-lg bg-[#8B0000]/15 text-[#8B0000]  flex items-center justify-center">
                    <HelpCircle className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-xs text-slate-900  block group-hover:text-[#8B0000]  transition-colors">
                      Ayuda y Desarrolladores
                    </span>
                    <span className="text-[11px] text-slate-500  line-clamp-2 mt-0.5">
                      Pautas departamentales, canal de soporte y autoría por Reyes Farías y Jesús Muñoz.
                    </span>
                  </div>
                  <span className="text-[10px] text-[#8B0000]  font-semibold flex items-center gap-1 pt-1">
                    Ver pautas <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Active Conversation Messages */}
          {messages.map((msg) => {
            const isUser = msg.sender === 'user';
            const suggestedActions = isUser ? [] : detectSuggestedActions(msg.text);

            return (
              <div
                key={msg.id}
                className={`flex gap-3 sm:gap-4 ${
                  isUser ? 'justify-end' : 'justify-start'
                } group`}
              >
                {/* Assistant Avatar */}
                {!isUser && (
                  <div className="w-8 h-8 rounded-xl bg-[#8B0000]/15 border border-[#8B0000]/30 p-0.5 flex items-center justify-center shrink-0 shadow-xs mt-1 overflow-hidden">
                    <img
                      src="/assets/aistudio/logo_3e09a471.png"
                      alt="IUTIRLA"
                      className="w-full h-full object-contain"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = '/logo.png';
                      }}
                    />
                  </div>
                )}

                {/* Message Bubble Container */}
                <div
                  className={`max-w-2xl sm:max-w-3xl rounded-2xl p-4 sm:p-5 transition-all shadow-xs ${
                    isUser
                      ? 'bg-[#720000] text-white font-medium rounded-br-xs'
                      : 'bg-slate-50  border border-slate-200  text-slate-800  rounded-bl-xs'
                  }`}
                >
                  {/* Sender title & time */}
                  <div className="flex items-center justify-between gap-4 mb-2 text-[11px] pb-1 border-b border-black/5 ">
                    <span className="font-bold tracking-tight flex items-center gap-1.5">
                      {isUser ? (
                        <>
                          <User className="w-3 h-3 text-[#8B0000]" />
                          <span>Personal Docente / Autorizado</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="w-3.5 h-3.5 text-[#720000] " />
                          <span className="text-slate-900  font-semibold">
                            Control de Estudio IUTIRLA
                          </span>
                          <span className="text-[10px] text-slate-500  font-normal">
                            · Información institucional disponible
                          </span>
                        </>
                      )}
                    </span>
                    <span className="opacity-60 text-[10px] font-mono">{msg.timestamp}</span>
                  </div>

                  {/* Body Content */}
                  <div className="space-y-2">
                    {isUser ? (
                      <p className="whitespace-pre-wrap text-sm leading-relaxed">{msg.text}</p>
                    ) : (
                      renderFormattedContent(msg.text, msg.id)
                    )}
                  </div>

                  {/* Suggested Interactive Action Chips for Assistant responses */}
                  {!isUser && suggestedActions.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-slate-200  flex flex-wrap gap-2">
                      {suggestedActions.map((action) => (
                        <button
                          key={action.id}
                          onClick={() => setActiveWidget(action.widgetType)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#720000]/10 hover:bg-[#720000]/20 text-[#720000]  border border-[#720000]/30 text-xs font-semibold transition-all hover:scale-[1.02] shadow-xs"
                        >
                          {action.widgetType === 'schedule' && <Clock className="w-3.5 h-3.5" />}
                          {action.widgetType === 'payment' && <CreditCard className="w-3.5 h-3.5" />}
                          {action.widgetType === 'aval' && <FileCheck className="w-3.5 h-3.5" />}
                          {action.widgetType === 'mora' && <AlertTriangle className="w-3.5 h-3.5" />}
                          {action.widgetType === 'mail' && <Mail className="w-3.5 h-3.5" />}
                          <span>{action.label}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Copy message text button */}
                  {!isUser && (
                    <div className="flex justify-end pt-2 text-slate-500 text-xs">
                      <button
                        onClick={() => copyToClipboard(msg.text, msg.id)}
                        className="flex items-center gap-1 hover:text-slate-700  transition-colors"
                        title="Copiar texto de la respuesta"
                      >
                        {copiedIndex === msg.id ? (
                          <Check className="w-3 h-3 text-emerald-500" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span className="text-[10px]">{copiedIndex === msg.id ? 'Copiado' : 'Copiar respuesta'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* User Avatar */}
                {isUser && (
                  <div className="w-8 h-8 rounded-xl bg-[#5a0000] text-[#8B0000] flex items-center justify-center shrink-0 font-black text-xs shadow-md mt-1">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            );
          })}

          {/* Thinking / Loading Indicator */}
          {isLoading && (
            <div className="flex gap-3 sm:gap-4 justify-start animate-pulse">
              <div className="w-8 h-8 rounded-xl bg-[#8B0000]/15 border border-[#8B0000]/30 p-0.5 flex items-center justify-center shrink-0 shadow-xs overflow-hidden">
                <img
                  src="/assets/aistudio/logo_3e09a471.png"
                  alt="IUTIRLA"
                  className="w-full h-full object-contain"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = '/logo.png';
                  }}
                />
              </div>
              <div className="bg-slate-50  border border-slate-200  rounded-2xl p-4 rounded-bl-xs text-xs text-slate-500  flex items-center gap-3">
                <div className="flex gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-[#720000]  animate-bounce" />
                  <div className="w-2 h-2 rounded-full bg-[#720000]  animate-bounce [animation-delay:0.2s]" />
                  <div className="w-2 h-2 rounded-full bg-[#720000]  animate-bounce [animation-delay:0.4s]" />
                </div>
                <span>Consultando información institucional disponible...</span>
              </div>
            </div>
          )}

          {/* Integrated Interactive Widgets */}
          {activeWidget === 'schedule' && (
            <div className="animate-fade-in">
              <InteractiveScheduleWidget onClose={() => setActiveWidget('none')} />
            </div>
          )}

          {activeWidget === 'payment' && (
            <div className="animate-fade-in">
              <InteractivePaymentWidget 
                onClose={() => setActiveWidget('none')} 
                onViewInvoice={onViewInvoice} 
              />
            </div>
          )}

          {activeWidget === 'aval' && (
            <div className="animate-fade-in">
              <InteractiveAvalWidget 
                onClose={() => setActiveWidget('none')} 
                onViewInvoice={onViewInvoice} 
              />
            </div>
          )}

          {activeWidget === 'mora' && (
            <div className="animate-fade-in">
              <InteractiveMoraWidget 
                onClose={() => setActiveWidget('none')} 
                onOpenPayment={() => setActiveWidget('payment')}
              />
            </div>
          )}

          {activeWidget === 'mail' && (
            <div className="animate-fade-in">
              <InteractiveMailWidget onClose={() => setActiveWidget('none')} />
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Cuadro inferior fijado con el acento vinotinto de la Suite */}
      <div className="border-t border-[#550000] bg-[#720000] px-4 py-2.5 sm:py-3 shrink-0 no-print text-white shadow-xl">
        <div className="max-w-4xl mx-auto space-y-1.5">
          {/* Prompt Input Box */}
          <div className="relative flex items-end gap-2 bg-white rounded-2xl p-1.5 sm:p-2 border border-red-200 focus-within:ring-2 focus-within:ring-[#8B0000]/30 focus-within:border-[#8B0000] transition-all shadow-md text-slate-900">
            <textarea
              ref={textareaRef}
              rows={1}
              value={inputText}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              placeholder="Escriba su consulta institucional, opción (1-4) o solicite redactar un oficio..."
              className="flex-1 bg-transparent border-none outline-hidden text-sm text-slate-900 placeholder:text-slate-500 resize-none max-h-36 px-2.5 py-1.5 leading-relaxed"
            />

            <button
              onClick={handleSend}
              disabled={!inputText.trim() || isLoading}
              className="p-2 sm:p-2.5 bg-[#8B0000] hover:bg-[#720000] disabled:opacity-40 text-white font-bold rounded-xl transition-all shadow-sm shrink-0 hover:scale-105 active:scale-95 disabled:hover:scale-100 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
              title="Enviar consulta (Enter)"
              aria-label="Enviar consulta institucional"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>

          {/* Microcopy footer acoplado */}
          <div className="text-[10.5px] text-center text-red-100/90 flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#8B0000] shrink-0" />
            <span className="truncate">
              IUTIRLA Control de Estudio · Informática Trimestre II · Contacto para remisión manual: <strong className="text-white font-mono">{INSTITUTION_INFO.paymentEmail}</strong>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
