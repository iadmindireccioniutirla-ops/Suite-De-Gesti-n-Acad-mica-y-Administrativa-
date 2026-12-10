/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { SCHEDULE_DATA, SUBJECTS_LIST, INSTITUTION_INFO, DAILY_EXIT_TIMES } from '../data/iutirlaData';
import { Clock, Copy, Check, Filter, Calendar, X, Building } from 'lucide-react';

interface InteractiveScheduleWidgetProps {
  onClose?: () => void;
}

export const InteractiveScheduleWidget: React.FC<InteractiveScheduleWidgetProps> = ({ onClose }) => {
  const [selectedDay, setSelectedDay] = useState<string>('all');
  const [selectedRoom, setSelectedRoom] = useState<string>('all');
  const [copied, setCopied] = useState<boolean>(false);

  const daysList: { id: 'lunes' | 'martes' | 'miercoles' | 'jueves' | 'viernes'; label: string }[] = [
    { id: 'lunes', label: 'Lunes' },
    { id: 'martes', label: 'Martes' },
    { id: 'miercoles', label: 'Miércoles' },
    { id: 'jueves', label: 'Jueves' },
    { id: 'viernes', label: 'Viernes' },
  ];

  const handleCopySchedule = () => {
    let text = `IUTIRLA - CONTROL DE ESTUDIO\nHORARIO OFICIAL: INFORMÁTICA - SEGUNDO TRIMESTRE\nHora de Ingreso: 07:30 AM\nHora de Salida: Culminación de la última materia\n\n`;
    SCHEDULE_DATA.forEach((block) => {
      text += `[${block.timeRange}]\n`;
      daysList.forEach((d) => {
        const subj = block.days[d.id];
        const room = block.rooms[d.id];
        text += `  • ${d.label}: ${subj ? `${subj} (Aula ${room})` : '(Sin actividad asignada)'}\n`;
      });
      text += '\n';
    });
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const activeDays = selectedDay === 'all' 
    ? daysList 
    : daysList.filter((d) => d.id === selectedDay);

  return (
    <div className="bg-[#720000] border-2 border-[#550000] rounded-2xl p-5 shadow-xl text-white my-4 space-y-4">
      {/* Header - Relleno #720000 con borde blanco y letra blanca */}
      <div className="bg-[#720000] rounded-xl p-4 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md border-2 border-white">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/15 text-amber-300 flex items-center justify-center font-bold shrink-0 shadow-inner">
            <Calendar className="w-5 h-5 text-amber-300" />
          </div>
          <div>
            <h4 className="text-sm sm:text-base font-bold text-white flex flex-wrap items-center gap-2">
              Horario Oficial — Informática (Segundo Trimestre)
              <span className="text-[10px] font-semibold bg-white/20 text-white px-2 py-0.5 rounded-full border border-white/40">
                Oficial IUTIRLA
              </span>
            </h4>
            <p className="text-xs text-red-100 mt-0.5">
              Ingreso reglamentario: <strong className="text-white font-bold">07:30 AM</strong> · Salida según última materia · <span className="text-amber-300 font-semibold">Aula 20 Exclusiva</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={handleCopySchedule}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#5a0000] hover:bg-[#480000] rounded-lg transition-colors border border-white/60 shadow-xs"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5 text-red-100" />}
            <span>{copied ? '¡Copiado!' : 'Copiar Horario'}</span>
          </button>
          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 text-red-200 hover:text-white rounded-lg hover:bg-[#5a0000] transition-colors"
              title="Cerrar vista interactiva"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Daily Exit Times Quick Bar (Los 5 días de la semana) - Borde blanco y letra blanca */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
        {daysList.map((d) => {
          const exitInfo = DAILY_EXIT_TIMES[d.id];
          const isSelected = selectedDay === d.id;
          return (
            <div 
              key={d.id} 
              onClick={() => setSelectedDay(selectedDay === d.id ? 'all' : d.id)}
              className={`p-3 rounded-xl transition-all cursor-pointer shadow-xs border-2 ${
                isSelected 
                  ? 'bg-[#500000] border-amber-300 text-white ring-2 ring-white/60' 
                  : 'bg-[#720000] border-white text-white hover:bg-[#5e0000]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-extrabold block text-xs uppercase tracking-wider text-amber-300">
                  {d.label}
                </span>
                {isSelected && (
                  <span className="text-[9px] bg-[#8B0000] text-white font-bold px-1.5 py-0.2 rounded">
                    Activo
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 mt-1.5 text-white font-bold text-xs">
                <Clock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>Salida: {exitInfo.exitTime}</span>
              </div>
              <span className="text-[10px] text-red-100 block truncate mt-1" title={exitInfo.lastSubject}>
                {exitInfo.lastSubject} (Aula 20)
              </span>
            </div>
          );
        })}
      </div>

      {/* Interactive Filters (Filtrar Día) - Borde blanco y letra blanca */}
      <div className="p-3 rounded-xl bg-[#720000] border-2 border-white flex flex-wrap items-center gap-2 text-xs text-white shadow-xs">
        <span className="text-white flex items-center gap-1.5 font-bold shrink-0">
          <Filter className="w-3.5 h-3.5 text-amber-300" /> Filtrar Día:
        </span>
        <button
          onClick={() => setSelectedDay('all')}
          className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
            selectedDay === 'all'
              ? 'bg-white text-[#720000] shadow-sm'
              : 'bg-[#5a0000] text-white hover:bg-[#480000] border border-white/60'
          }`}
        >
          Semana Completa
        </button>
        {daysList.map((d) => (
          <button
            key={d.id}
            onClick={() => setSelectedDay(d.id)}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
              selectedDay === d.id
                ? 'bg-white text-[#720000] shadow-sm'
                : 'bg-[#5a0000] text-white hover:bg-[#480000] border border-white/60'
            }`}
          >
            {d.label}
          </button>
        ))}

        <div className="ml-auto flex items-center gap-2 shrink-0">
          <span className="text-white font-bold">Aula:</span>
          <select
            value={selectedRoom}
            onChange={(e) => setSelectedRoom(e.target.value)}
            className="bg-[#5a0000] border border-white/60 text-white text-xs rounded-lg px-2.5 py-1 outline-hidden font-semibold cursor-pointer"
          >
            <option value="all" className="bg-[#720000] text-white">Aula 20 (Única Aula Asignada)</option>
            <option value="20" className="bg-[#720000] text-white">Aula 20 (Informática)</option>
          </select>
        </div>
      </div>

      {/* Cuadro interior del horario: fondo blanco con lineas #720000 */}
      <div className="overflow-x-auto rounded-xl border-2 border-[#720000] bg-white shadow-md">
        <table className="w-full text-xs text-left border-collapse border border-[#720000] bg-white text-slate-900">
          <thead>
            <tr className="bg-white text-[#720000] uppercase font-bold text-[11px] border-b-2 border-[#720000]">
              <th className="p-3 w-28 shrink-0 border-r border-[#720000] text-[#720000]">Bloque</th>
              {activeDays.map((d) => (
                <th key={d.id} className="p-3 border-r border-[#720000] last:border-r-0 text-[#720000]">
                  {d.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#720000] bg-white">
            {SCHEDULE_DATA.map((block) => (
              <tr key={block.id} className="border-b border-[#720000] hover:bg-red-50/30 transition-colors">
                <td className="p-3 font-mono font-bold text-[#720000] whitespace-nowrap bg-white border-r border-[#720000]">
                  {block.timeRange}
                </td>
                {activeDays.map((d) => {
                  const subject = block.days[d.id];
                  const room = block.rooms[d.id] || '20';
                  const isRoomMatched = selectedRoom === 'all' || room === selectedRoom || selectedRoom === '20';

                  if (!subject) {
                    return (
                      <td key={d.id} className="p-3 text-slate-400 italic bg-white border-r border-[#720000] last:border-r-0">
                        Sin actividad asignada
                      </td>
                    );
                  }

                  if (!isRoomMatched) {
                    return (
                      <td key={d.id} className="p-3 text-slate-400 opacity-40 bg-white border-r border-[#720000] last:border-r-0">
                        {subject} (Aula {room})
                      </td>
                    );
                  }

                  const meta = SUBJECTS_LIST[subject];

                  return (
                    <td key={d.id} className="p-3 border-r border-[#720000] last:border-r-0 bg-white">
                      {/* Cuadro de la materia: relleno #720000 con letras blancas */}
                      <div className="p-2.5 rounded-lg bg-[#720000] border border-[#550000] space-y-1.5 shadow-sm">
                        <span className="font-bold text-white block leading-snug">
                          {subject}
                        </span>
                        <div className="flex items-center gap-2 text-[10px]">
                          <span className="px-1.5 py-0.5 rounded bg-white text-[#720000] font-extrabold shadow-2xs">
                            Aula 20
                          </span>
                          {meta && (
                            <span className="text-red-100 font-mono">
                              {meta.code} · {meta.credits} UC
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Footer reference */}
      <div className="flex flex-wrap items-center justify-between text-[11px] text-red-100 pt-2 border-t border-[#550000]">
        <span>Aula Asignada: <strong className="text-white font-bold">Aula 20 (Exclusiva para todas las materias de Informática)</strong></span>
        <span>Referencia Oficial: <strong className="text-white font-bold">Horario Segundo Trimestre Informatica.png</strong></span>
      </div>
    </div>
  );
};
