/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { INSTITUTION_INFO } from '../data/iutirlaData';
import { Mail, Copy, Check, FileCheck, Send } from 'lucide-react';

export const InstitutionalMailWriter: React.FC = () => {
  const [templateType, setTemplateType] = useState<string>('horario');
  const [recipient, setRecipient] = useState<string>('Personal Docente de Informática');
  const [studentOrTeacherName, setStudentOrTeacherName] = useState<string>('[Nombre del solicitante]');
  const [customDetail, setCustomDetail] = useState<string>('Segundo Trimestre - Período Regular');
  const [copied, setCopied] = useState<boolean>(false);

  const getTemplateContent = () => {
    const today = new Date().toLocaleDateString('es-VE', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    switch (templateType) {
      case 'horario':
        return `DE: [Dependencia remitente] <[correo institucional]>
PARA: ${recipient}
FECHA: ${today}
ASUNTO: [OFICIAL] Horario Académico y Hora de Ingreso - Segundo Trimestre (Informática)

Estimado(a) ${studentOrTeacherName}:

Por instrucciones del Departamento de Control de Estudio del IUTIRLA, le notificamos las pautas oficiales de ingreso y permanencia institucional para el presente período académico:

1. HORA DE INGRESO:
   La hora fijada de ingreso institucional es a las 07:30 AM en punto.

2. HORA DE SALIDA:
   Corresponde a la finalización de la última materia en ejecución según la carga horaria establecida.

3. AULA ASIGNADA DEL SEGUNDO TRIMESTRE (INFORMÁTICA):
   • Aula 20 (Exclusiva para todas las materias: Organización y Estructura del Computador, Inglés Instrumental II, Matemática II, Inteligencia Emocional, Estructura de Datos, Análisis y Diseño de Sistemas I, Programación I).

Para la consulta detallada de bloques horarios por día (Lunes a Viernes), sírvase revisar el boletín oficial "Horario Segundo Trimestre Informatica.png".

Atentamente,
Departamento de Control de Estudio
Instituto Universitario de Tecnología Industrial "Rodolfo Loero Arismendi" (IUTIRLA)
Sistema desarrollado por: Reyes Farías y Jesús Muñoz`;

      case 'pago':
        return `DE: [Dependencia remitente] <[correo institucional]>
PARA: ${recipient}
FECHA: ${today}
ASUNTO: [INSTRUCCIÓN] Procedimiento de Pago en SAA IUTIRLA y Carga de Captura

Estimado(a) ${studentOrTeacherName}:

Le remitimos los lineamientos vigentes del Departamento de Control de Estudio para la tramitación de pagos e inscripción:

1. MÉTODO DE PAGO:
   Únicamente mediante transferencia bancaria efectuada directamente a la institución. No se recibe efectivo en caja.

2. OBTENCIÓN DEL NÚMERO DE CUENTA:
   El número de cuenta oficial debe solicitarse directamente en las oficinas de la institución o consignarse a través de la asesoría online autorizada.

3. CONSIGNACIÓN EN PORTAL SAA IUTIRLA:
   • Ingrese al sistema SAA con sus credenciales institucionales.
   • Seleccione el apartado de "Inscripción o pagos pendientes".
   • Transcriba los datos de la transacción (referencia, banco, fecha y monto).
   • Adjunte la captura digital del comprobante bancario (PESO MÁXIMO ADMITIDO: 6 MB).
   • Presione "Siguiente" hasta finalizar y espere la confirmación.

4. FACTURACIÓN Y AVAL:
   Una vez verificado el pago, el Departamento de Control de Estudio emitirá la factura digital o aval correspondiente. La facturación es exclusivamente digital.

Atentamente,
Departamento de Control de Estudio - IUTIRLA`;

      case 'mora':
        return `DE: [Dependencia remitente] <[correo institucional]>
PARA: ${recipient}
FECHA: ${today}
ASUNTO: [URGENTE] Regularización de Materias Pendientes / Expiración de Lapso Admitido

Estimado(a) ${studentOrTeacherName}:

[Indicar la situación académica únicamente después de verificar el registro correspondiente.]

NOTIFICACIÓN REGLAMENTARIA:
La cancelación de la deuda y registro de la asignatura debe efectuarse estrictamente dentro del LAPSO DE TIEMPO ADMITIDO a través del apartado de Pago Pendiente en el sistema SAA IUTIRLA.

En caso de que dicho lapso haya expirado, el sistema no admitirá el registro directo y USTED DEBERÁ DIRIGIRSE OBLIGATORIAMENTE AL DEPARTAMENTO DE ATENCIÓN AL CLIENTE del IUTIRLA en sede administrativa para solicitar el desbloqueo o prórroga correspondiente.

Evite inconvenientes académicos y proceda a formalizar su estatus en los lapsos señalados.

Atentamente,
Departamento de Control de Estudio / Coordinación de Informática
IUTIRLA`;

      case 'aval':
        return `DE: [Dependencia remitente] <[correo institucional]>
PARA: ${recipient}
FECHA: ${today}
ASUNTO: [OFICIAL] Emisión y Validación de Aval Académico - Segundo Trimestre

Estimado(a) ${studentOrTeacherName}:

Por medio de la presente, solicito al Departamento de Control de Estudio del IUTIRLA la revisión del trámite y, de corresponder, la emisión del Aval Oficial correspondiente a [trámite / período].

El comprobante y los datos del trámite se remiten para su verificación y respaldo en el correo institucional: ${INSTITUTION_INFO.paymentEmail}.

Detalle del aval: ${customDetail}

Atentamente,
Departamento de Control de Estudio
Instituto Universitario de Tecnología Industrial "Rodolfo Loero Arismendi" (IUTIRLA)`;

      default:
        return '';
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(getTemplateContent());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-900 dark:text-amber-400 mb-1">
            <Mail className="w-4 h-4 shrink-0" />
            <span>REDACCIÓN Y CARGA DE INFORMACIÓN INSTITUCIONAL</span>
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Generador de Correos y Comunicados Oficiales
          </h3>
          <p className="text-xs text-slate-500">
            Estructure comunicaciones y notificaciones respetando estrictamente la información provista
          </p>
        </div>

        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-900 bg-amber-400 hover:bg-amber-300 rounded-md transition-colors shrink-0"
        >
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          <span>{copied ? 'Copiado al Portapapeles' : 'Copiar Texto Completo'}</span>
        </button>
      </div>

      {/* Template selector & inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Plantilla Institucional
          </label>
          <select
            value={templateType}
            onChange={(e) => setTemplateType(e.target.value)}
            className="w-full text-xs px-2.5 py-1.5 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
          >
            <option value="horario">1. Horario y Hora de Ingreso</option>
            <option value="pago">2. Pagos SAA y Captura (6 MB)</option>
            <option value="aval">3. Aval Oficial y Facturación</option>
            <option value="mora">4. Mora / Atención al Cliente</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Destinatario
          </label>
          <input
            type="text"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            className="w-full text-xs px-2.5 py-1.5 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Nombre / Remitente
          </label>
          <input
            type="text"
            value={studentOrTeacherName}
            onChange={(e) => setStudentOrTeacherName(e.target.value)}
            className="w-full text-xs px-2.5 py-1.5 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Detalle / Motivo
          </label>
          <input
            type="text"
            value={customDetail}
            onChange={(e) => setCustomDetail(e.target.value)}
            className="w-full text-xs px-2.5 py-1.5 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Preview block */}
      <div className="p-4 rounded-xl bg-slate-900 text-slate-200 font-mono text-xs whitespace-pre-wrap leading-relaxed max-h-80 overflow-y-auto border border-slate-800">
        {getTemplateContent()}
      </div>
    </div>
  );
};
