/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { INSTITUTION_INFO } from '../data/iutirlaData';
import { 
  Plus, 
  MessageSquare, 
  Clock, 
  CreditCard, 
  FileCheck, 
  AlertTriangle, 
  Mail, 
  HelpCircle, 
  ShieldCheck, 
  Trash2, 
  PanelLeftClose
} from 'lucide-react';

export interface ChatSessionMeta {
  id: string;
  title: string;
  updatedAt: number;
}

interface GeminiSidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  sessions: ChatSessionMeta[];
  currentSessionId: string;
  onSelectSession: (id: string) => void;
  onNewSession: () => void;
  onDeleteSession: (id: string) => void;
  onTriggerSkill: (skillId: number | string) => void;
}

export const GeminiSidebar: React.FC<GeminiSidebarProps> = ({
  isOpen,
  onToggle,
  sessions,
  currentSessionId,
  onSelectSession,
  onNewSession,
  onDeleteSession,
  onTriggerSkill,
}) => {
  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div 
          onClick={onToggle}
          className="fixed inset-0 bg-slate-950/60 z-40 lg:hidden backdrop-blur-xs transition-opacity"
        />
      )}

      {/* Sidebar container with hexadecimal #720000 */}
      <aside
        className={`fixed lg:static top-0 bottom-0 left-0 z-50 flex flex-col bg-[#720000] border-r border-[#550000] text-slate-100 transition-all duration-300 ease-in-out ${
          isOpen 
            ? 'w-72 translate-x-0' 
            : '-translate-x-full lg:translate-x-0 lg:w-0 lg:overflow-hidden lg:border-none'
        }`}
      >
        {/* Brand header */}
        <div className="p-4 border-b border-[#550000] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/40 p-1 flex items-center justify-center shrink-0 shadow-md overflow-hidden">
              <img
                src="/assets/aistudio/logoiutirla_3e09a471.png"
                alt="Logo IUTIRLA"
                className="w-full h-full object-contain drop-shadow-xs"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = '/logoiutirla.png';
                }}
              />
            </div>
            <div className="overflow-hidden">
              <span className="font-extrabold text-sm text-white tracking-tight block truncate">
                Control de Estudio
              </span>
              <span className="text-[10px] text-amber-300 font-semibold block uppercase tracking-wider">
                IUTIRLA · Docente
              </span>
            </div>
          </div>

          <button
            onClick={onToggle}
            className="p-1.5 text-red-200 hover:text-white rounded-lg hover:bg-[#5a0000] transition-colors"
            title="Colapsar barra lateral"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        </div>

        {/* New Session Button */}
        <div className="p-3">
          <button
            onClick={onNewSession}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#5a0000] hover:bg-[#480000] text-white font-semibold text-xs border border-[#8b0000] transition-all shadow-sm group"
          >
            <div className="flex items-center gap-2">
              <Plus className="w-4 h-4 text-amber-300 group-hover:rotate-90 transition-transform duration-200" />
              <span>Nueva gestión</span>
            </div>
            <span className="text-[10px] text-amber-200/70 font-mono bg-[#400000] px-1.5 py-0.5 rounded border border-[#660000]">
              Ctrl+K
            </span>
          </button>
        </div>

        {/* Scrollable sections */}
        <div className="flex-1 overflow-y-auto px-3 space-y-5 scrollbar-thin scrollbar-thumb-[#550000]">
          {/* Quick Skill Modules (1 al 4 separados + Redactor + Ayuda) */}
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-red-200/80 px-2 uppercase tracking-wider block mb-1">
              Módulos de la Skill
            </span>

            <button
              onClick={() => onTriggerSkill(1)}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-red-100 hover:text-white hover:bg-[#5a0000] transition-colors text-left group"
            >
              <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="truncate">1. Horarios e Ingreso (07:30)</span>
            </button>

            <button
              onClick={() => onTriggerSkill(2)}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-red-100 hover:text-white hover:bg-[#5a0000] transition-colors text-left group"
            >
              <CreditCard className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">2. Registro de comprobantes de pagos</span>
            </button>

            <button
              onClick={() => onTriggerSkill(3)}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-red-100 hover:text-white hover:bg-[#5a0000] transition-colors text-left group"
            >
              <FileCheck className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="truncate">3. Aval (Facturación y Aval Oficial)</span>
            </button>

            <button
              onClick={() => onTriggerSkill(4)}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-red-100 hover:text-white hover:bg-[#5a0000] transition-colors text-left group"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-rose-300 shrink-0" />
              <span className="truncate">4. Mora y Materias Pendientes</span>
            </button>

            <button
              onClick={() => onTriggerSkill('redactor')}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-red-100 hover:text-white hover:bg-[#5a0000] transition-colors text-left group"
            >
              <Mail className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              <span className="truncate">Redactor Institucional</span>
            </button>

            <button
              onClick={() => onTriggerSkill('ayuda')}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-red-100 hover:text-white hover:bg-[#5a0000] transition-colors text-left group"
            >
              <HelpCircle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="truncate">Ayuda y Desarrolladores</span>
            </button>
          </div>

          {/* Conversations History */}
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-red-200/80 px-2 uppercase tracking-wider block mb-1">
              Consultas Recientes
            </span>

            {sessions.length === 0 ? (
              <p className="text-[11px] text-red-300/60 px-2 italic">Sin consultas previas</p>
            ) : (
              sessions.map((sess) => (
                <div
                  key={sess.id}
                  className={`group flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    sess.id === currentSessionId
                      ? 'bg-[#500000] text-amber-300 border border-[#8b0000] font-semibold shadow-xs'
                      : 'text-red-100 hover:text-white hover:bg-[#5a0000]/60'
                  }`}
                >
                  <button
                    onClick={() => onSelectSession(sess.id)}
                    className="flex items-center gap-2 flex-1 text-left truncate mr-1"
                  >
                    <MessageSquare className="w-3.5 h-3.5 shrink-0 opacity-70" />
                    <span className="truncate">{sess.title}</span>
                  </button>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteSession(sess.id);
                    }}
                    className="opacity-70 group-hover:opacity-100 hover:opacity-100 p-1 text-red-200 hover:text-white rounded hover:bg-[#6b0000] transition-all shrink-0"
                    title={`Eliminar "${sess.title}"`}
                    aria-label={`Eliminar consulta ${sess.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Compact Rules & Destination Email Footer */}
        <div className="p-3 border-t border-[#550000] bg-[#480000] space-y-2">
          <div className="flex items-center justify-between text-[11px] font-semibold text-amber-300">
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
              Control de Estudio IUTIRLA
            </span>
            <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300">
              Vigente
            </span>
          </div>

          <div className="p-1.5 rounded bg-[#380000] border border-[#550000] text-[10px] space-y-0.5">
            <span className="text-red-200/80 block font-medium">Destino de pagos y avales:</span>
            <span className="text-amber-200 font-mono text-[9.5px] block truncate" title={INSTITUTION_INFO.paymentEmail}>
              {INSTITUTION_INFO.paymentEmail}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1 text-[10px] text-red-200 font-mono">
            <div className="p-1 rounded bg-[#380000] border border-[#550000] truncate">
              ⏰ <span className="text-white">Ingreso: 07:30</span>
            </div>
            <div className="p-1 rounded bg-[#380000] border border-[#550000] truncate">
              💻 <span className="text-white">Inf. Trimestre II</span>
            </div>
            <div className="p-1 rounded bg-[#380000] border border-[#550000] truncate">
              📎 <span className="text-white">SAA: Máx 6 MB</span>
            </div>
            <div className="p-1 rounded bg-[#380000] border border-[#550000] truncate">
              🧾 <span className="text-white">Aval Digital</span>
            </div>
          </div>

          <div className="text-[10px] text-red-200/70 text-center pt-1 border-t border-[#550000]">
            Desarrollado por <span className="text-white font-medium">Reyes Farías</span> y <span className="text-white font-medium">Jesús Muñoz</span>
          </div>
        </div>
      </aside>
    </>
  );
};
