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
  Building2, 
  Copy, 
  Check, 
  X,
  FileSpreadsheet
} from 'lucide-react';

interface InteractiveMoraWidgetProps {
  onClose?: () => void;
  onOpenPayment?: () => void;
}

export const InteractiveMoraWidget: React.FC<InteractiveMoraWidgetProps> = ({
  onClose,
  onOpenPayment,
}) => {
  const [daysElapsed, setDaysElapsed] = useState<number>(0);
  const admittedLimitDays = 15;
  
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

  const generateLetterText = () => {
    return `Ciudadano(a):
Coordinador(a) del Departamento de Atención al Cliente / Control de Estudio
Instituto Universitario de Tecnología Industrial "Rodolfo Loero Arismendi" (IUTIRLA)

Asunto: Solicitud de Desbloqueo y Regularización de Materias Pendientes / Expiración de Lapso Admitido

Por medio de la presente, yo, ${studentFullName}, titular de la Cédula de Identidad ${studentId}, estudiante de la carrera de Informática (Segundo Trimestre), solicito la revisión del siguiente caso verificado:

${selectedSubjects.map((s) => `• ${s} (${SUBJECTS_LIST[s]?.code || 'INF-XXX'}) - ${SUBJECTS_LIST[s]?.credits || 3} UC`).join('\n')}

Según los días ingresados (${daysElapsed}), el lapso ordinario de ${admittedLimitDays} días se encuentra ${isExpired ? 'vencido; corresponde dirigirse al Departamento de Atención al Cliente para consultar el desbloqueo administrativo' : 'vigente'}.

Materia(s) o deuda(s) pendiente(s): ${selectedSubjects.length ? selectedSubjects.join(', ') : '[Indicar únicamente después de verificar el registro]'}

Solicito la revisión de mi caso y las indicaciones correspondientes para continuar el trámite en IUTIRLA SAA. El comprobante debe cumplir el máximo permitido de 6 MB.

Sin otro particular al que hacer referencia, quedo a la espera de su pronta y favorable respuesta.

Atentamente,
${studentFullName}
C.I. ${studentId}
Desarrollado bajo el sistema de Control de Estudio: Reyes Farías y Jesús Muñoz`;
  };

  const handleCopyLetter = () => {
    navigator.clipboard.writeText(generateLetterText());
    setCopiedLetter(true);
    setTimeout(() => setCopiedLetter(false), 2000);
  };

  return (
    <div className="bg-white/90  border border-slate-200/80 rounded-2xl p-5 shadow-xl text-slate-900 my-4 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-rose-500/20 text-rose-700 flex items-center justify-center font-bold">
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              4. Mora y Materias Pendientes
              <span className="text-[10px] font-semibold bg-rose-500/20 text-rose-800 px-2 py-0.5 rounded-full">
                Lapso Límite: 15 Días
              </span>
            </h4>
            <p className="text-xs text-slate-500">
              Evaluación reglamentaria de días transcurridos y derivación a Atención al Cliente
            </p>
          </div>
        </div>

        {onClose && (
          <button
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Days elapsed slider */}
      <div className="p-4 bg-slate-100/60 rounded-xl space-y-3 border border-slate-200/60">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-700 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#8B0000]" />
            Días transcurridos desde el inicio del plazo:
          </span>
          <span className="font-mono font-bold text-base px-2.5 py-0.5 rounded bg-white text-[#8B0000] border border-slate-200">
            {daysElapsed} días
          </span>
        </div>

        <input
          type="range"
          min="0"
          max="35"
          value={daysElapsed}
          onChange={(e) => setDaysElapsed(parseInt(e.target.value))}
          className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-[#8B0000]"
        />

        <div className="flex justify-between text-[10px] text-slate-500">
          <span>Día 0 (Inicio)</span>
          <span className="text-[#8B0000] font-bold">Límite: 15 días ordinarios</span>
          <span>Día 35+ (Expirado)</span>
        </div>
      </div>

      {/* Status Alert Banner */}
      {isExpired ? (
        <div className="p-4 rounded-xl bg-rose-500/15 border-2 border-rose-500/60 text-xs space-y-2">
          <div className="flex items-center gap-2 text-rose-700 font-bold text-sm">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>ADVERTENCIA OBLIGATORIA: LAPSO ADMITIDO EXPIRADO ({daysElapsed} días)</span>
          </div>
          <p className="text-slate-700 leading-relaxed">
            Al haber expirado el lapso de tiempo admitido (15 días ordinarios), <strong className="text-slate-900 underline">el usuario DEBERÁ DIRIGIRSE OBLIGATORIAMENTE AL DEPARTAMENTO DE ATENCIÓN AL CLIENTE</strong> del IUTIRLA para solicitar la autorización de desbloqueo previo antes de transferir.
          </p>
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs space-y-1.5">
          <div className="flex items-center gap-2 text-emerald-700 font-bold">
            <CheckCircle className="w-4 h-4 shrink-0" />
            <span>Dentro del Lapso Admitido ({daysElapsed} de {admittedLimitDays} días)</span>
          </div>
          <p className="text-slate-700">
            Según el plazo registrado, aún cuenta con {admittedLimitDays - daysElapsed} días ordinarios para gestionar el pago pendiente en <strong>IUTIRLA SAA</strong>. Confirme los datos bancarios oficiales con Control de Estudio.
          </p>
          {onOpenPayment && (
            <button
              onClick={onOpenPayment}
              className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-md font-semibold text-xs transition-colors"
            >
              <span>Ir a Carga de Pago en SAA</span>
            </button>
          )}
        </div>
      )}

      {/* Select subjects to repeat/pending */}
      <div className="space-y-2">
        <label className="block text-xs font-semibold text-slate-700">
          Seleccione la(s) asignatura(s) con retraso o a cursar nuevamente:
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          {Object.values(SUBJECTS_LIST).map((sub) => {
            const isChecked = selectedSubjects.includes(sub.name);
            return (
              <button
                type="button"
                key={sub.code}
                onClick={() => toggleSubject(sub.name)}
                className={`flex items-center justify-between p-2.5 rounded-lg border text-left transition-all ${
                  isChecked
                    ? 'bg-[#8B0000]/20 border-[#8B0000] text-slate-900 font-medium'
                    : 'bg-slate-100/40 border-slate-200/60 text-slate-500 hover:bg-slate-100'
                }`}
              >
                <div>
                  <span className="block text-xs text-slate-900">{sub.name}</span>
                  <span className="text-[10px] text-slate-500 font-mono">{sub.code} · Aula {sub.room}</span>
                </div>
                <span className="text-xs font-bold text-[#8B0000]">{sub.credits} UC</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Letter Generator */}
      <div className="p-3 bg-slate-100/60 rounded-xl border border-slate-200 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#8B0000]" />
            Carta de Regularización / Solicitud a Atención al Cliente
          </span>
          <button
            onClick={handleCopyLetter}
            className="flex items-center gap-1 px-2.5 py-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md border border-slate-200 transition-colors"
          >
            {copiedLetter ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
            <span>{copiedLetter ? 'Copiada' : 'Copiar Carta'}</span>
          </button>
        </div>
        <pre className="p-3 bg-white rounded-lg text-[11px] font-mono text-slate-700 whitespace-pre-wrap max-h-40 overflow-y-auto leading-relaxed border border-slate-200">
          {generateLetterText()}
        </pre>
      </div>
    </div>
  );
};
