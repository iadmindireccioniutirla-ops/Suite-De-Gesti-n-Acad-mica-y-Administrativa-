/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { SCHEDULE_DATA, SUBJECTS_LIST, INSTITUTION_INFO, DAILY_EXIT_TIMES } from '../data/iutirlaData';
import { 
  Clock, 
  Printer, 
  Copy, 
  Check, 
  Filter, 
  Info, 
  X, 
  Download, 
  FileImage, 
  ExternalLink,
  BookOpen,
  Building
} from 'lucide-react';

export const ScheduleModule: React.FC = () => {
  const [selectedDay, setSelectedDay] = useState<string>('all');
  const [selectedRoom, setSelectedRoom] = useState<string>('all');
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [copied, setCopied] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<'interactive' | 'official_sheet'>('interactive');
  
  // Selected subject for side panel details
  const [activeSubjectDetail, setActiveSubjectDetail] = useState<{
    subjectName: string;
    roomNumber: string;
    timeBlock: string;
    dayLabel: string;
  } | null>(null);

  // Optional uploaded custom bulletin image fallback
  const [uploadedBulletinUrl, setUploadedBulletinUrl] = useState<string | null>(null);

  const daysList: { id: 'lunes' | 'martes' | 'miercoles' | 'jueves' | 'viernes'; label: string }[] = [
    { id: 'lunes', label: 'Lunes' },
    { id: 'martes', label: 'Martes' },
    { id: 'miercoles', label: 'Miércoles' },
    { id: 'jueves', label: 'Jueves' },
    { id: 'viernes', label: 'Viernes' },
  ];

  const roomsList = ['13', '15', '16', '20'];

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

  const handlePrint = () => {
    window.print();
  };

  // Find all schedule occurrences of a subject
  const getSubjectOccurrences = (subjectName: string) => {
    const occurrences: { day: string; time: string; room: string }[] = [];
    SCHEDULE_DATA.forEach((block) => {
      daysList.forEach((d) => {
        if (block.days[d.id] === subjectName) {
          occurrences.push({
            day: d.label,
            time: block.timeRange,
            room: block.rooms[d.id] || '',
          });
        }
      });
    });
    return occurrences;
  };

  // Download bulletin as vector SVG
  const handleDownloadBulletinSvg = () => {
    const svgElement = document.getElementById('iutirla-svg-bulletin');
    if (!svgElement) return;

    const svgData = new XMLSerializer().serializeToString(svgElement);
    const blob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Horario_Segundo_Trimestre_Informatica_IUTIRLA.svg';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const dayExitInfo = selectedDay !== 'all' && DAILY_EXIT_TIMES[selectedDay] ? DAILY_EXIT_TIMES[selectedDay] : null;

  return (
    <div className="space-y-6">
      {/* Policy Notice Box */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-900 dark:text-amber-400 mb-1">
              <Clock className="w-4 h-4 shrink-0" />
              <span>NORMATIVA OFICIAL DE ASISTENCIA E INGRESO</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              1. Horarios y Horas de Ingreso de la Institución
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Hora de Ingreso Institucional: <strong className="text-slate-900 dark:text-white">{INSTITUTION_INFO.entryTime}</strong></span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <span>Hora de Salida: <strong className="text-slate-900 dark:text-white">Finalización de la última materia en ejecución</strong></span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <span>Carrera: <strong className="text-slate-900 dark:text-white">Informática (Segundo Trimestre)</strong></span>
            </div>

            {/* Calculated departure time banner based on active schedule state */}
            <div className="mt-3 p-3 rounded-lg bg-blue-50/70 dark:bg-slate-800/80 border border-blue-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-blue-950 dark:text-amber-400">
                  {dayExitInfo
                    ? `Cálculo de Salida para ${selectedDay.charAt(0).toUpperCase() + selectedDay.slice(1)}:`
                    : 'Cálculo de Salida Reglamentaria:'}
                </span>
                <span className="text-slate-700 dark:text-slate-200">
                  {dayExitInfo
                    ? `${dayExitInfo.exitTime} (tras culminar ${dayExitInfo.lastSubject} en Aula ${dayExitInfo.classroom} · ${dayExitInfo.totalBlocks} bloques académicos)`
                    : 'Lunes: salida a las 10:35 AM (4 bloques) | Martes a Viernes: salida a las 12:10 PM (6 bloques)'}
                </span>
              </div>
              <span className="text-[11px] font-mono text-slate-500">
                Apertura institucional: 07:30 AM
              </span>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 shrink-0 no-print">
            <button
              onClick={handleCopySchedule}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copiado' : 'Copiar Texto'}</span>
            </button>
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 rounded-md transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimir Horario</span>
            </button>
          </div>
        </div>

        {/* View Switcher & Filters */}
        <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Modo de vista:</span>
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
              <button
                onClick={() => setViewMode('interactive')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  viewMode === 'interactive'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                Matriz Interactiva
              </button>
              <button
                onClick={() => setViewMode('official_sheet')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  viewMode === 'official_sheet'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                Boletín Institucional (PNG / SVG)
              </button>
            </div>
          </div>

          {/* Interactive Filters (for interactive matrix) */}
          {viewMode === 'interactive' && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <label htmlFor="day-filter" className="text-xs text-slate-500 dark:text-slate-400">Día:</label>
                <select
                  id="day-filter"
                  value={selectedDay}
                  onChange={(e) => setSelectedDay(e.target.value)}
                  className="text-xs py-1 px-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                >
                  <option value="all">Todos los días</option>
                  {daysList.map((d) => (
                    <option key={d.id} value={d.id}>{d.label}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <label htmlFor="room-filter" className="text-xs text-slate-500 dark:text-slate-400">Aula:</label>
                <select
                  id="room-filter"
                  value={selectedRoom}
                  onChange={(e) => setSelectedRoom(e.target.value)}
                  className="text-xs py-1 px-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                >
                  <option value="all">Todas las aulas</option>
                  {roomsList.map((r) => (
                    <option key={r} value={r}>Aula {r}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <label htmlFor="subject-filter" className="text-xs text-slate-500 dark:text-slate-400">Materia:</label>
                <select
                  id="subject-filter"
                  value={selectedSubject}
                  onChange={(e) => setSelectedSubject(e.target.value)}
                  className="text-xs py-1 px-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 max-w-[180px] truncate"
                >
                  <option value="all">Todas las materias</option>
                  {Object.keys(SUBJECTS_LIST).map((sub) => (
                    <option key={sub} value={sub}>{sub}</option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main Schedule Content */}
      {viewMode === 'interactive' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Schedule Matrix Table */}
          <div className={`${activeSubjectDetail ? 'lg:col-span-8' : 'lg:col-span-12'} bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs transition-all`}>
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 block">
                  CRONOGRAMA SEMANAL POR BLOQUES HORARIOS
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Haga clic en cualquier tarjeta de clase para ver su código, UC y detalles en el panel lateral.
                </span>
              </div>
              <span className="text-xs font-mono text-blue-900 dark:text-amber-400 shrink-0">
                07:30 AM — 12:10 PM
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border-2 border-[#720000] bg-white shadow-xs">
              <table className="w-full text-left text-xs border-collapse border border-[#720000] bg-white">
                <thead>
                  <tr className="bg-white text-[#720000] border-b-2 border-[#720000]">
                    <th className="py-3 px-3.5 font-bold w-28 whitespace-nowrap border-r border-[#720000] text-[#720000]">Horario</th>
                    {daysList
                      .filter((d) => selectedDay === 'all' || selectedDay === d.id)
                      .map((d) => (
                        <th key={d.id} className="py-3 px-3.5 font-bold min-w-[180px] border-r border-[#720000] last:border-r-0 text-[#720000]">
                          {d.label}
                        </th>
                      ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#720000] bg-white">
                  {SCHEDULE_DATA.map((block) => (
                    <tr key={block.id} className="border-b border-[#720000] hover:bg-red-50/30 transition-colors">
                      <td className="py-3 px-3.5 font-mono font-medium text-slate-900 whitespace-nowrap align-top border-r border-[#720000] bg-white">
                        <span className="block font-bold text-[#720000]">
                          {block.timeRange}
                        </span>
                        <span className="text-[11px] text-slate-500">45 min</span>
                      </td>

                      {daysList
                        .filter((d) => selectedDay === 'all' || selectedDay === d.id)
                        .map((d) => {
                          const subjectName = block.days[d.id];
                          const roomNumber = block.rooms[d.id];

                          // Filter matching
                          const matchesRoom = selectedRoom === 'all' || roomNumber === selectedRoom;
                          const matchesSubject = selectedSubject === 'all' || subjectName === selectedSubject;
                          const isHighlighted = matchesRoom && matchesSubject;

                          if (!subjectName) {
                            return (
                              <td key={d.id} className="py-3 px-3.5 text-slate-400 italic align-top border-r border-[#720000] last:border-r-0 bg-white">
                                <span className="text-slate-400 block text-[11px] py-2">
                                  (Sin actividad asignada)
                                </span>
                              </td>
                            );
                          }

                          const meta = SUBJECTS_LIST[subjectName];
                          const isSelected = activeSubjectDetail?.subjectName === subjectName && activeSubjectDetail?.timeBlock === block.timeRange && activeSubjectDetail?.dayLabel === d.label;

                          return (
                            <td
                              key={d.id}
                              className={`py-2 px-3 align-top transition-opacity border-r border-[#720000] last:border-r-0 bg-white ${
                                isHighlighted ? 'opacity-100' : 'opacity-30'
                              }`}
                            >
                              {/* Legible Class Card showing Subject Name + Room/Section clearly */}
                              <button
                                type="button"
                                onClick={() => setActiveSubjectDetail({
                                  subjectName,
                                  roomNumber: roomNumber || '',
                                  timeBlock: block.timeRange,
                                  dayLabel: d.label,
                                })}
                                title={`Materia: ${subjectName} · Aula: ${roomNumber} · Código: ${meta?.code || 'INF-XXX'} · ${meta?.credits || 3} UC. Haga clic para ver detalles.`}
                                className={`w-full text-left rounded-lg p-3 transition-all focus:outline-none cursor-pointer border ${
                                  isSelected
                                    ? 'bg-[#720000] text-white border-[#720000] shadow-md ring-2 ring-[#720000]/30'
                                    : 'bg-white hover:bg-red-50/50 text-slate-900 border border-[#720000]'
                                }`}
                              >
                                <span className={`font-semibold text-xs leading-snug block line-clamp-2 ${isSelected ? 'text-white' : 'text-[#720000]'}`}>
                                  {subjectName}
                                </span>
                                <div className="mt-2 flex items-center justify-between text-[11px]">
                                  <span className={`font-bold px-1.5 py-0.5 rounded ${
                                    isSelected
                                      ? 'bg-white/20 text-white'
                                      : 'bg-[#720000] text-white'
                                  }`}>
                                    Aula / Sec {roomNumber}
                                  </span>
                                  <span className="text-[10px] opacity-75">
                                    Ver ficha →
                                  </span>
                                </div>
                              </button>
                            </td>
                          );
                        })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Interactive Details Side Panel (Moved secondary info here per request) */}
          {activeSubjectDetail && (
            <aside aria-label="Detalles de la asignatura seleccionada" className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-lg space-y-4 animate-in fade-in slide-in-from-right duration-200">
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <span className="text-[10px] font-bold text-blue-900 dark:text-amber-400 uppercase tracking-wider block">
                    FICHA TÉCNICA DE ASIGNATURA
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                    {activeSubjectDetail.subjectName}
                  </h3>
                </div>
                <button
                  onClick={() => setActiveSubjectDetail(null)}
                  className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  title="Cerrar panel lateral"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Subject metadata metrics */}
              {SUBJECTS_LIST[activeSubjectDetail.subjectName] && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
                    <span className="text-[10px] uppercase font-semibold text-slate-500 block">
                      Código Oficial
                    </span>
                    <span className="text-sm font-mono font-bold text-blue-900 dark:text-amber-400 block mt-0.5">
                      {SUBJECTS_LIST[activeSubjectDetail.subjectName].code}
                    </span>
                  </div>

                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
                    <span className="text-[10px] uppercase font-semibold text-slate-500 block">
                      Unidades Crédito
                    </span>
                    <span className="text-sm font-mono font-bold text-slate-900 dark:text-white block mt-0.5">
                      {SUBJECTS_LIST[activeSubjectDetail.subjectName].credits} UC
                    </span>
                  </div>
                </div>
              )}

              {/* Classroom & Selected Block Info */}
              <div className="p-3.5 rounded-lg bg-blue-50/50 dark:bg-slate-800 border border-blue-100 dark:border-slate-700 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-300">Sesión Seleccionada:</span>
                  <strong className="text-slate-900 dark:text-white">{activeSubjectDetail.dayLabel}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-300">Bloque Horario:</span>
                  <strong className="font-mono text-slate-900 dark:text-white">{activeSubjectDetail.timeBlock}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-300">Espacio Asignado:</span>
                  <strong className="text-blue-900 dark:text-amber-400">Aula / Sección {activeSubjectDetail.roomNumber}</strong>
                </div>
              </div>

              {/* All Scheduled Classes for this Subject across the week */}
              <div>
                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-2">
                  Carga Horaria Semanal Completa:
                </span>
                <div className="space-y-1.5">
                  {getSubjectOccurrences(activeSubjectDetail.subjectName).map((occ, idx) => (
                    <div
                      key={idx}
                      className="p-2 rounded bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/60 flex items-center justify-between text-[11px]"
                    >
                      <span className="font-semibold text-slate-900 dark:text-white">{occ.day}</span>
                      <span className="font-mono text-slate-600 dark:text-slate-400">{occ.time}</span>
                      <span className="text-blue-900 dark:text-amber-400 font-medium">Aula {occ.room}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Departmental notes */}
              <div className="p-3 rounded-lg bg-slate-100/70 dark:bg-slate-800/80 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed border border-slate-200 dark:border-slate-700">
                <strong>Regla de Asistencia:</strong> La sesión inicia a la hora pautada según el bloque. Se requiere permanencia hasta el fin del período docente asignado.
              </div>

              <button
                onClick={() => setActiveSubjectDetail(null)}
                className="w-full py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-lg transition-colors"
              >
                Cerrar Panel Lateral
              </button>
            </aside>
          )}
        </div>
      ) : (
        /* Official Bulletin View (Boletín Institucional PNG / SVG con datos reales del horario) */
        <div className="space-y-4">
          {/* Action and source controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 no-print">
            <div className="flex items-center gap-2">
              <FileImage className="w-4 h-4 text-blue-900 dark:text-amber-400" />
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                Boletín Gráfico Oficial: <code>Horario Segundo Trimestre Informatica.png</code>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleDownloadBulletinSvg}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-900 bg-amber-400 hover:bg-amber-300 rounded-md transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Descargar SVG / Gráfico</span>
              </button>
              <button
                onClick={handlePrint}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-950 hover:bg-blue-900 dark:bg-slate-800 rounded-md transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Imprimir Boletín</span>
              </button>
            </div>
          </div>

          {/* High-fidelity Vector & HTML Institutional Bulletin */}
          <div className="bg-white dark:bg-slate-950 p-6 sm:p-10 rounded-2xl border-2 border-slate-300 dark:border-slate-700 shadow-xl overflow-hidden print:border-none print:shadow-none relative">
            {/* Watermark in background */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none opacity-[0.03] dark:opacity-[0.05] overflow-hidden">
              <span className="text-8xl sm:text-9xl font-black rotate-[-25deg] tracking-widest text-slate-900 dark:text-white">
                IUTIRLA
              </span>
            </div>

            {/* Generated SVG & HTML Bulletin */}
            <div className="relative z-10 space-y-6">
              {/* Institutional Header */}
              <div className="text-center pb-6 border-b-2 border-slate-800 dark:border-slate-600 space-y-1">
                <div className="flex items-center justify-center gap-3 mb-2">
                  {/* Vector Institutional Shield Icon */}
                  <svg id="iutirla-svg-bulletin" width="44" height="44" viewBox="0 0 100 100" className="inline-block" aria-label="Escudo oficial IUTIRLA">
                    <polygon points="50,5 95,25 80,85 50,98 20,85 5,25" fill="#0B192C" stroke="#D97706" strokeWidth="4" />
                    <circle cx="50" cy="50" r="26" fill="#1E3A8A" stroke="#FBBF24" strokeWidth="2" />
                    <text x="50" y="56" fill="#FBBF24" fontSize="18" fontWeight="bold" textAnchor="middle" fontFamily="sans-serif">IU</text>
                  </svg>
                </div>
                <span className="text-[10px] sm:text-xs uppercase tracking-widest text-slate-500 font-semibold block">
                  REPÚBLICA BOLIVARIANA DE VENEZUELA · MINISTERIO DEL PODER POPULAR PARA LA EDUCACIÓN UNIVERSITARIA
                </span>
                <h3 className="text-lg sm:text-2xl font-black text-blue-950 dark:text-amber-400 tracking-tight">
                  INSTITUTO UNIVERSITARIO DE TECNOLOGÍA INDUSTRIAL &quot;RODOLFO LOERO ARISMENDI&quot; (IUTIRLA)
                </h3>
                <p className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300">
                  DEPARTAMENTO DE CONTROL DE ESTUDIO · COORDINACIÓN DE INFORMÁTICA
                </p>
                <div className="pt-2">
                  <span className="inline-block px-4 py-1.5 bg-blue-950 text-white dark:bg-amber-500 dark:text-slate-950 rounded-md text-xs font-black tracking-wider uppercase">
                    HORARIO OFICIAL: INFORMÁTICA — SEGUNDO TRIMESTRE
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Documento de Referencia Oficial: <code>Horario Segundo Trimestre Informatica.png</code>
                </p>
              </div>

              {/* Official Schedule Grid Table */}
              <div className="overflow-x-auto rounded-xl border-2 border-[#720000] bg-white shadow-xs">
                <table className="w-full text-xs border border-[#720000] text-center border-collapse bg-white">
                  <thead>
                    <tr className="bg-white border-b-2 border-[#720000] font-bold text-[#720000]">
                      <th className="p-2.5 border-r border-[#720000] w-32 text-[#720000]">HORARIO</th>
                      <th className="p-2.5 border-r border-[#720000] text-[#720000]">LUNES</th>
                      <th className="p-2.5 border-r border-[#720000] text-[#720000]">MARTES</th>
                      <th className="p-2.5 border-r border-[#720000] text-[#720000]">MIÉRCOLES</th>
                      <th className="p-2.5 border-r border-[#720000] text-[#720000]">JUEVES</th>
                      <th className="p-2.5 text-[#720000]">VIERNES</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#720000] bg-white">
                    {SCHEDULE_DATA.map((block) => (
                      <tr 
                        key={block.id} 
                        className="bg-white border-b border-[#720000] hover:bg-red-50/20"
                      >
                        <td className="p-2.5 border-r border-[#720000] font-mono font-bold text-[#720000] bg-white">
                          {block.timeRange}
                        </td>
                        <td className="p-2.5 border-r border-[#720000] bg-white">
                          {block.days.lunes ? (
                            <div>
                              <strong className="block text-slate-900 leading-tight">{block.days.lunes}</strong>
                              <span className="text-[11px] font-bold text-[#720000]">Aula / Sec {block.rooms.lunes}</span>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">--</span>
                          )}
                        </td>
                        <td className="p-2.5 border-r border-[#720000] bg-white">
                          {block.days.martes ? (
                            <div>
                              <strong className="block text-slate-900 leading-tight">{block.days.martes}</strong>
                              <span className="text-[11px] font-bold text-[#720000]">Aula / Sec {block.rooms.martes}</span>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">--</span>
                          )}
                        </td>
                        <td className="p-2.5 border-r border-[#720000] bg-white">
                          {block.days.miercoles ? (
                            <div>
                              <strong className="block text-slate-900 leading-tight">{block.days.miercoles}</strong>
                              <span className="text-[11px] font-bold text-[#720000]">Aula / Sec {block.rooms.miercoles}</span>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">--</span>
                          )}
                        </td>
                        <td className="p-2.5 border-r border-[#720000] bg-white">
                          {block.days.jueves ? (
                            <div>
                              <strong className="block text-slate-900 leading-tight">{block.days.jueves}</strong>
                              <span className="text-[11px] font-bold text-[#720000]">Aula / Sec {block.rooms.jueves}</span>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">--</span>
                          )}
                        </td>
                        <td className="p-2.5 bg-white">
                          {block.days.viernes ? (
                            <div>
                              <strong className="block text-slate-900 leading-tight">{block.days.viernes}</strong>
                              <span className="text-[11px] font-bold text-[#720000]">Aula / Sec {block.rooms.viernes}</span>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">--</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Institutional Notes and Signatures Footer */}
              <div className="pt-6 border-t-2 border-slate-800 dark:border-slate-600 grid grid-cols-1 md:grid-cols-2 gap-6 items-end">
                <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                  <p className="font-bold text-slate-900 dark:text-white">NOTAS INSTITUCIONALES DEL DEPARTAMENTO:</p>
                  <p>• <strong>Hora de ingreso de la institución:</strong> 07:30 AM.</p>
                  <p>• <strong>Hora de salida:</strong> Corresponde a la finalización de la última materia en ejecución según el horario.</p>
                  <p>• Sistema desarrollado por los alumnos <strong>Reyes Farías</strong> y <strong>Jesús Muñoz</strong>.</p>
                </div>

                <div className="text-right">
                  <div className="inline-block p-4 border border-dashed border-slate-400 dark:border-slate-600 rounded-lg text-center bg-slate-50/50 dark:bg-slate-900">
                    <span className="text-xs font-serif italic text-slate-800 dark:text-slate-200 block font-semibold">
                      Departamento de Control de Estudio
                    </span>
                    <span className="text-[10px] text-slate-500 block">
                      IUTIRLA · SELLO DIGITAL DE AUTORIZACIÓN
                    </span>
                    <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-bold block mt-1">
                      ✓ AVALADO Y VIGENTE
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
