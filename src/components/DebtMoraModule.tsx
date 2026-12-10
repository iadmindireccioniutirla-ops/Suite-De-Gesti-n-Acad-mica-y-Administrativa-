/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { SUBJECTS_LIST } from '../data/iutirlaData';
import { 
  AlertTriangle, 
  CheckCircle, 
  Clock, 
  ArrowRight, 
  Copy, 
  Check, 
  CalendarDays,
  FileSpreadsheet
} from 'lucide-react';

interface DebtMoraModuleProps {
  onGoToPayments: () => void;
}

export const DebtMoraModule: React.FC<DebtMoraModuleProps> = ({ onGoToPayments }) => {
  // Mora Calculator State
  const [daysElapsed, setDaysElapsed] = useState<number>(0);
  const admittedLimitDays = 15; // Lapso de tiempo admitido (15 días reglamentarios)
  
  // Pending subjects selection
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [studentFullName, setStudentFullName] = useState<string>('[Nombre del estudiante]');
  const [studentId, setStudentId] = useState<string>('[C.I.]');
  const [copiedLetter, setCopiedLetter] = useState<boolean>(false);

  const isExpired = daysElapsed > admittedLimitDays;

  const toggleSubject = (name: string) => {
    if (selectedSubjects.includes(name)) {
      setSelectedSubjects(selectedSubjects.filter((s) => s !== name));
    } else {
      setSelectedSubjects([...selectedSubjects, name]);
    }
  };

  const totalCredits = selectedSubjects.reduce((acc, sub) => {
    return acc + (SUBJECTS_LIST[sub]?.credits || 3);
  }, 0);

  const generateLetterText = () => {
    return `Ciudadano(a):
Coordinador(a) del Departamento de Atención al Cliente / Control de Estudio
Instituto Universitario de Tecnología Industrial "Rodolfo Loero Arismendi" (IUTIRLA)

Asunto: ${isExpired ? 'Consulta de desbloqueo administrativo por vencimiento de lapso' : 'Consulta sobre regularización de materia pendiente'}

Por medio de la presente, yo, ${studentFullName}, titular de la Cédula de Identidad ${studentId}, estudiante de la carrera de Informática (Segundo Trimestre), solicito la revisión del siguiente caso verificado:

${selectedSubjects.map((s) => `• ${s} (${SUBJECTS_LIST[s]?.code || 'INF-XXX'}) - ${SUBJECTS_LIST[s]?.credits || 3} UC`).join('\n')}

Según los días ingresados (${daysElapsed}), el lapso ordinario de ${admittedLimitDays} días se encuentra ${isExpired ? 'vencido; corresponde dirigirse al Departamento de Atención al Cliente para consultar el desbloqueo administrativo' : 'vigente'}.

Materia(s) o deuda(s) pendiente(s): ${selectedSubjects.length ? selectedSubjects.join(', ') : '[Indicar únicamente después de verificar el registro]'}

Solicito la revisión de mi caso y las indicaciones correspondientes para continuar el trámite en IUTIRLA SAA. El comprobante debe cumplir el máximo permitido de 6 MB.

Agradeciendo de antemano su pronta atención y colaboración.

Atentamente,
${studentFullName}
C.I. ${studentId}
Carrera: Informática
IUTIRLA`;
  };

  const handleCopyLetter = () => {
    navigator.clipboard.writeText(generateLetterText());
    setCopiedLetter(true);
    setTimeout(() => setCopiedLetter(false), 2000);
  };

  return (
    <div className="space-y-8">
      {/* Policy Box */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-semibold text-blue-900 dark:text-amber-400 mb-1">
          <Clock className="w-4 h-4 shrink-0" />
          <span>NORMATIVA OFICIAL DE RETRASOS Y MATERIAS REPETIDAS</span>
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          3. Mora y Pago de Materias Pendientes
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
          Si posee una deuda pendiente o una materia con retraso y necesita volver a cursarla, la cancelación de la deuda a la institución <strong>debe realizarse dentro del lapso de tiempo admitido</strong>; de lo contrario, deberá dirigirse obligatoriamente al <strong>departamento de atención al cliente</strong>.
        </p>

        {/* Core Instruction Callout */}
        <div className="mt-4 p-4 rounded-lg bg-blue-50/70 dark:bg-slate-800/80 border border-blue-200 dark:border-slate-700">
          <span className="text-xs font-bold text-blue-950 dark:text-amber-300 block mb-1">
            Instrucción Principal Reglamentaria:
          </span>
          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            Dirigirse a la página de la institución (<strong>IUTIRLA SAA</strong>), ir al apartado de <strong>pago pendiente</strong>, realizar la transferencia al número de cuenta de la institución sin errores y adjuntar las pruebas de pago mediante <strong>datos e imagen</strong> (máximo 6 MB).
          </p>
        </div>
      </div>

      {/* Interactive Mora & Deadline Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-6">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-blue-900 dark:text-amber-400" />
                <span>Simulador de Lapso Admitido y Mora</span>
              </h3>
              <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                Límite: {admittedLimitDays} días ordinarios
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Introduzca los días transcurridos verificados en el expediente. Este simulador no consulta automáticamente el registro SAA.
            </p>
          </div>

          <div>
            <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              <label htmlFor="days-range">Días transcurridos desde la fecha de corte:</label>
              <span className="font-mono font-bold text-sm text-slate-900 dark:text-white">
                {daysElapsed} días
              </span>
            </div>
            <input
              id="days-range"
              type="range"
              min="0"
              max="30"
              value={daysElapsed}
              onChange={(e) => setDaysElapsed(Number(e.target.value))}
              className="w-full accent-blue-900 dark:accent-amber-500 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-400 mt-1">
              <span>Día 1</span>
              <span className="font-semibold text-slate-700 dark:text-slate-300">Día 15 (Límite admitido)</span>
              <span>Día 30</span>
            </div>
          </div>

          {/* Dynamic Evaluation Card */}
          {!isExpired ? (
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
              <div className="flex items-start gap-3">
                <CheckCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <span className="text-xs font-bold text-emerald-900 dark:text-emerald-300 uppercase tracking-wide block">
                    ✓ Estado: Dentro del Lapso Admitido ({daysElapsed} / {admittedLimitDays} días)
                  </span>
                  <p className="text-xs text-emerald-800 dark:text-emerald-200 leading-relaxed">
                    Según los días informados, el lapso de 15 días ordinarios aún está vigente. Puede gestionar el pago pendiente en <strong>IUTIRLA SAA</strong>; confirme previamente los datos bancarios oficiales con Control de Estudio.
                  </p>
                  <div className="pt-2">
                    <button
                      onClick={onGoToPayments}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors"
                    >
                      <span>Ir al Módulo de Pagos SAA</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                <div className="space-y-2">
                  <span className="text-xs font-bold text-red-900 dark:text-red-200 uppercase tracking-wide block">
                    ⚠ ALERTA REGLAMENTARIA: LAPSO DE TIEMPO ADMITIDO VENCIDO
                  </span>
                  <p className="text-xs text-red-800 dark:text-red-300 leading-relaxed font-medium">
                    Según los días informados, el lapso de {admittedLimitDays} días ordinarios está vencido. Antes de continuar con el pago, <strong>debe dirigirse obligatoriamente al Departamento de Atención al Cliente</strong> para consultar el desbloqueo administrativo.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Pending Subjects Selector */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-blue-900 dark:text-amber-400" />
                <span>Materias Pendientes a Cursar Nuevamente</span>
              </h3>
              <p className="text-[11px] text-slate-500">
                Seleccione las asignaturas que incluirá en el borrador, previa verificación del expediente (Informática, Segundo Trimestre)
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-blue-900 dark:text-amber-400">
              {totalCredits} Créditos (UC)
            </span>
          </div>

          <div className="space-y-2">
            {Object.entries(SUBJECTS_LIST).map(([name, meta]) => {
              const isSelected = selectedSubjects.includes(name);
              return (
                <div
                  key={name}
                  onClick={() => toggleSubject(name)}
                  className={`cursor-pointer p-2.5 rounded-lg border transition-all flex items-center justify-between text-xs ${
                    isSelected
                      ? 'border-blue-900 dark:border-amber-400 bg-blue-50/50 dark:bg-slate-800'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => {}} // handled by parent div
                      className="rounded accent-blue-900 dark:accent-amber-400"
                    />
                    <div>
                      <span className="font-semibold text-slate-900 dark:text-white block">
                        {name}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {meta.code} · Aula {meta.room}
                      </span>
                    </div>
                  </div>
                  <span className="font-mono text-slate-600 dark:text-slate-400 font-medium">
                    {meta.credits} UC
                  </span>
                </div>
              );
            })}
          </div>

          <div className="pt-2 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
            <span>Asignaturas seleccionadas: <strong>{selectedSubjects.length}</strong></span>
            <span>Total de créditos a inscribir: <strong>{totalCredits} UC</strong></span>
          </div>
        </div>
      </div>

      {/* Letter to Customer Service Generator (If Expired) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Redactor de Comunicación: Solicitud a Atención al Cliente
            </h3>
            <p className="text-xs text-slate-500">
              Plantilla formal pre-redactada lista para consignar en caso de mora o vencimiento de lapso
            </p>
          </div>
          <button
            onClick={handleCopyLetter}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-900 bg-amber-400 hover:bg-amber-300 rounded-md transition-colors shrink-0"
          >
            {copiedLetter ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedLetter ? 'Copiado al Portapapeles' : 'Copiar Carta Oficial'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Nombre del Alumno / Docente
            </label>
            <input
              type="text"
              value={studentFullName}
              onChange={(e) => setStudentFullName(e.target.value)}
              className="w-full text-xs px-3 py-1.5 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Cédula de Identidad
            </label>
            <input
              type="text"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className="w-full text-xs px-3 py-1.5 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 font-mono text-[11px] text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed max-h-56 overflow-y-auto">
          {generateLetterText()}
        </div>
      </div>
    </div>
  );
};
